const PROTOCOL = window.location.protocol === 'https:' ? 'https:' : 'http:'; // NOSONAR
const API_HOST = window.location.hostname || 'localhost';
const PRODUCT_API = `${PROTOCOL}//${API_HOST}:5001`;
const CART_API = `${PROTOCOL}//${API_HOST}:5002`;

let allProducts = [];
let currentCategory = 'All';

async function checkHealth() {
    try {
        const resP = await fetch(`${PRODUCT_API}/health`);
        if (resP.ok) {
            document.getElementById('status-product').innerHTML = `<span class="h-2 w-2 rounded-full bg-emerald-400"></span> Products (:5001)`;
        }
    } catch (err) {
        console.warn('Product health check failed:', err);
        document.getElementById('status-product').innerHTML = `<span class="h-2 w-2 rounded-full bg-rose-500"></span> Products (:5001)`;
    }

    try {
        const resC = await fetch(`${CART_API}/health`);
        if (resC.ok) {
            document.getElementById('status-cart').innerHTML = `<span class="h-2 w-2 rounded-full bg-emerald-400"></span> Cart + Redis (:5002)`;
        }
    } catch (err) {
        console.warn('Cart health check failed:', err);
        document.getElementById('status-cart').innerHTML = `<span class="h-2 w-2 rounded-full bg-rose-500"></span> Cart (:5002)`;
    }
}

async function loadProducts() {
    const grid = document.getElementById('productGrid');
    try {
        const response = await fetch(`${PRODUCT_API}/products`);
        if (!response.ok) {
            throw new Error('Product API error');
        }
        allProducts = await response.json();
        renderProducts(allProducts);
    } catch (err) {
        console.error('Failed to load products:', err);
        grid.innerHTML = `<div class="col-span-full text-center py-12 bg-white rounded-2xl border border-rose-100 shadow-xs">
            <i class="fa-solid fa-plug-circle-xmark text-rose-500 text-4xl mb-3"></i>
            <p class="font-bold text-slate-800 text-lg">Product Service Unreachable (Port 5001)</p>
            <p class="text-sm text-slate-500 mt-1">Verify that the product-service container is running and EC2 security group allows TCP 5001.</p>
        </div>`;
    }
}

function renderProducts(products) {
    const grid = document.getElementById('productGrid');
    if (products.length === 0) {
        grid.innerHTML = `<div class="col-span-full text-center py-14 text-slate-500">
            <i class="fa-solid fa-magnifying-glass text-3xl text-slate-300 mb-2"></i>
            <p class="font-medium">No matching grocery items found.</p>
        </div>`;
        return;
    }

    grid.innerHTML = products.map(p => `
        <div class="group bg-white rounded-2xl border border-slate-100 shadow-xs hover:shadow-lg transition-all duration-200 overflow-hidden flex flex-col">
            <div class="relative h-48 bg-slate-100 overflow-hidden">
                <img src="${p.image}" alt="${p.name}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition duration-300">
                ${p.badge ? `<span class="absolute top-3 left-3 bg-emerald-600/95 backdrop-blur-xs text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shadow-xs">${p.badge}</span>` : ''}
            </div>
            <div class="p-4 flex-1 flex flex-col justify-between">
                <div>
                    <span class="text-[11px] font-bold uppercase tracking-wider text-emerald-600">${p.category}</span>
                    <h4 class="font-bold text-slate-900 text-base mt-0.5 line-clamp-1">${p.name}</h4>
                    <p class="text-xs font-medium text-slate-500 mt-0.5">${p.unit}</p>
                </div>
                <div class="flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
                    <div>
                        <span class="text-xs text-slate-400 block">Price</span>
                        <span class="text-lg font-extrabold text-slate-900">₹${p.price}</span>
                    </div>
                    <button onclick="handleAddClick(${p.id})" class="bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 hover:border-emerald-600 px-4 py-2 rounded-xl text-sm font-bold transition flex items-center gap-1.5 cursor-pointer">
                        <i class="fa-solid fa-plus text-xs"></i> Add
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

function handleAddClick(productId) {
    const product = allProducts.find(item => item.id === productId);
    if (product) {
        addToCart(product);
    }
}

function selectCategory(category, clickedBtn) {
    currentCategory = category;
    document.querySelectorAll('.cat-btn').forEach(btn => {
        btn.className = 'cat-btn bg-white text-slate-600 hover:bg-slate-100 border border-slate-200 px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition cursor-pointer';
    });
    clickedBtn.className = 'cat-btn bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shadow-xs transition cursor-pointer';
    filterProducts();
}

function filterProducts() {
    const query = document.getElementById('searchInput').value.toLowerCase().trim();
    const filtered = allProducts.filter(p => {
        const matchesCat = currentCategory === 'All' || p.category === currentCategory;
        const matchesSearch = p.name.toLowerCase().includes(query) || p.category.toLowerCase().includes(query);
        return matchesCat && matchesSearch;
    });
    renderProducts(filtered);
}

async function loadCart() {
    try {
        const res = await fetch(`${CART_API}/cart`);
        if (!res.ok) {
            return;
        }
        const data = await res.json();
        document.getElementById('cartBadge').innerText = data.total_items || 0;
        document.getElementById('cartTotal').innerText = `₹${data.total_amount || 0}`;

        const container = document.getElementById('cartItemsContainer');
        if (!data.items || data.items.length === 0) {
            container.innerHTML = `
                <div class="text-center py-20 text-slate-400">
                    <i class="fa-solid fa-basket-shopping text-5xl mb-3 text-slate-200"></i>
                    <p class="font-bold text-slate-600">Your cart is empty</p>
                    <p class="text-xs mt-1">Add fresh groceries from the store to begin!</p>
                </div>`;
            return;
        }

        container.innerHTML = data.items.map(item => `
            <div class="flex items-center gap-3.5 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                <img src="${item.image}" alt="${item.name}" class="w-16 h-16 rounded-xl object-cover bg-white border border-slate-100">
                <div class="flex-1 min-w-0">
                    <h5 class="font-bold text-sm text-slate-900 truncate">${item.name}</h5>
                    <p class="text-xs text-slate-500">${item.unit} • ₹${item.price}</p>
                    <p class="text-sm font-extrabold text-emerald-700 mt-1">₹${item.price * item.quantity}</p>
                </div>
                <div class="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 shadow-2xs">
                    <button onclick="updateQty(${item.id}, -1)" class="text-slate-500 hover:text-emerald-600 font-bold px-1 cursor-pointer">-</button>
                    <span class="text-xs font-extrabold w-4 text-center text-slate-800">${item.quantity}</span>
                    <button onclick="updateQty(${item.id}, 1)" class="text-slate-500 hover:text-emerald-600 font-bold px-1 cursor-pointer">+</button>
                </div>
            </div>
        `).join('');
    } catch (err) {
        console.warn('Cart sync pending:', err);
    }
}

async function addToCart(product) {
    try {
        const res = await fetch(`${CART_API}/cart/add`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(product)
        });
        if (!res.ok) {
            throw new Error('Failed to add item');
        }
        showToast(`Added ${product.name} to cart`);
        loadCart();
    } catch (err) {
        console.error('Add to cart error:', err);
        showToast("Cart Service offline (Port 5002)");
    }
}

async function updateQty(id, change) {
    try {
        await fetch(`${CART_API}/cart/update`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, change })
        });
        loadCart();
    } catch (err) {
        console.error('Update qty error:', err);
        showToast("Unable to update cart");
    }
}

async function checkout() {
    const total = document.getElementById('cartTotal').innerText;
    if (total === '₹0') {
        showToast("Your cart is empty!");
        return;
    }
    try {
        await fetch(`${CART_API}/cart/clear`, { method: 'POST' });
        loadCart();
        toggleCart();
        showToast("Order placed successfully!");
    } catch (err) {
        console.error('Checkout error:', err);
        showToast("Checkout failed. Try again.");
    }
}

function toggleCart() {
    document.getElementById('cartDrawer').classList.toggle('translate-x-full');
    document.getElementById('cartOverlay').classList.toggle('hidden');
}

function showToast(msg) {
    const toast = document.getElementById('toast');
    document.getElementById('toastMsg').innerText = msg;
    toast.classList.remove('opacity-0');
    setTimeout(() => toast.classList.add('opacity-0'), 2500);
}

checkHealth();
loadProducts();
loadCart();
