const buildServiceUrl = (port, path) => {
    const url = new URL(window.location.origin);
    url.port = String(port);
    url.pathname = path;
    return url.toString();
};

let allProducts = [];
let currentCategory = 'All';

function updateStatusBadge(elementId, label, isOnline) {
    const el = document.getElementById(elementId);
    if (!el) {
        return;
    }
    el.replaceChildren();
    const dot = document.createElement('span');
    dot.className = isOnline ? 'dot dot-green' : 'dot dot-red';
    el.appendChild(dot);
    el.appendChild(document.createTextNode(` ${label}`));
}

async function checkHealth() {
    try {
        const resP = await fetch(buildServiceUrl(5001, '/health'));
        updateStatusBadge('status-product', 'Products (:5001)', resP.ok);
    } catch (err) {
        console.warn('Product health check failed:', err);
        updateStatusBadge('status-product', 'Products (:5001)', false);
    }

    try {
        const resC = await fetch(buildServiceUrl(5002, '/health'));
        updateStatusBadge('status-cart', 'Cart + Redis (:5002)', resC.ok);
    } catch (err) {
        console.warn('Cart health check failed:', err);
        updateStatusBadge('status-cart', 'Cart (:5002)', false);
    }
}

function showMessageBox(container, title, subtitle) {
    container.replaceChildren();
    const box = document.createElement('div');
    box.className = 'empty-state';

    const heading = document.createElement('h3');
    heading.textContent = title;

    const desc = document.createElement('p');
    desc.textContent = subtitle;

    box.appendChild(heading);
    box.appendChild(desc);
    container.appendChild(box);
}

function createProductCard(product) {
    const card = document.createElement('article');
    card.className = 'product-card';

    const imgWrap = document.createElement('div');
    imgWrap.className = 'product-img-wrap';

    const img = document.createElement('img');
    img.src = product.image;
    img.alt = product.name;
    img.loading = 'lazy';
    imgWrap.appendChild(img);

    if (product.badge) {
        const badge = document.createElement('span');
        badge.className = 'product-badge';
        badge.textContent = product.badge;
        imgWrap.appendChild(badge);
    }

    const body = document.createElement('div');
    body.className = 'product-body';

    const topInfo = document.createElement('div');
    const cat = document.createElement('span');
    cat.className = 'product-cat';
    cat.textContent = product.category;

    const title = document.createElement('h4');
    title.className = 'product-title';
    title.textContent = product.name;

    const unit = document.createElement('p');
    unit.className = 'product-unit';
    unit.textContent = product.unit;

    topInfo.append(cat, title, unit);

    const footer = document.createElement('div');
    footer.className = 'product-footer';

    const price = document.createElement('span');
    price.className = 'product-price';
    price.textContent = `₹${product.price}`;

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'add-btn';
    addBtn.textContent = '+ Add';
    addBtn.addEventListener('click', () => addToCart(product));

    footer.append(price, addBtn);
    body.append(topInfo, footer);
    card.append(imgWrap, body);
    return card;
}

function renderProducts(products) {
    const grid = document.getElementById('productGrid');
    if (products.length === 0) {
        showMessageBox(grid, 'No matching grocery items found', 'Try a different search term or category.');
        return;
    }

    grid.replaceChildren();
    products.forEach((product) => {
        grid.appendChild(createProductCard(product));
    });
}

async function loadProducts() {
    const grid = document.getElementById('productGrid');
    try {
        const response = await fetch(buildServiceUrl(5001, '/products'));
        if (!response.ok) {
            throw new Error('Product API error');
        }
        allProducts = await response.json();
        renderProducts(allProducts);
    } catch (err) {
        console.error('Failed to load products:', err);
        showMessageBox(
            grid,
            'Product Service Unreachable (Port 5001)',
            'Verify that the product-service container is running and TCP port 5001 is open.'
        );
    }
}

function filterProducts() {
    const input = document.getElementById('searchInput');
    const query = input ? input.value.toLowerCase().trim() : '';

    const filtered = allProducts.filter((product) => {
        const matchesCat = currentCategory === 'All' || product.category === currentCategory;
        const matchesSearch =
            product.name.toLowerCase().includes(query) ||
            product.category.toLowerCase().includes(query);
        return matchesCat && matchesSearch;
    });

    renderProducts(filtered);
}

function createCartItemRow(item) {
    const row = document.createElement('div');
    row.className = 'cart-item';

    const img = document.createElement('img');
    img.src = item.image;
    img.alt = item.name;

    const info = document.createElement('div');
    info.className = 'cart-item-info';

    const title = document.createElement('h4');
    title.textContent = item.name;

    const sub = document.createElement('p');
    sub.textContent = `${item.unit} • ₹${item.price} × ${item.quantity} = ₹${item.price * item.quantity}`;

    info.append(title, sub);

    const controls = document.createElement('div');
    controls.className = 'qty-controls';

    const decBtn = document.createElement('button');
    decBtn.type = 'button';
    decBtn.className = 'qty-btn';
    decBtn.textContent = '-';
    decBtn.addEventListener('click', () => updateQty(item.id, -1));

    const qtyText = document.createElement('span');
    qtyText.textContent = String(item.quantity);

    const incBtn = document.createElement('button');
    incBtn.type = 'button';
    incBtn.className = 'qty-btn';
    incBtn.textContent = '+';
    incBtn.addEventListener('click', () => updateQty(item.id, 1));

    controls.append(decBtn, qtyText, incBtn);
    row.append(img, info, controls);
    return row;
}

async function loadCart() {
    try {
        const res = await fetch(buildServiceUrl(5002, '/cart'));
        if (!res.ok) {
            return;
        }
        const data = await res.json();
        document.getElementById('cartBadge').textContent = String(data.total_items || 0);
        document.getElementById('cartTotal').textContent = `₹${data.total_amount || 0}`;

        const container = document.getElementById('cartItemsContainer');
        if (!data.items || data.items.length === 0) {
            showMessageBox(container, 'Your cart is empty', 'Add fresh groceries from the store to begin!');
            return;
        }

        container.replaceChildren();
        data.items.forEach((item) => {
            container.appendChild(createCartItemRow(item));
        });
    } catch (err) {
        console.warn('Cart sync pending:', err);
    }
}

async function addToCart(product) {
    try {
        const res = await fetch(buildServiceUrl(5002, '/cart/add'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(product)
        });
        if (!res.ok) {
            throw new Error('Failed to add item');
        }
        showToast(`Added ${product.name} to cart`);
        await loadCart();
    } catch (err) {
        console.error('Add to cart error:', err);
        showToast('Cart Service offline (Port 5002)');
    }
}

async function updateQty(id, change) {
    try {
        await fetch(buildServiceUrl(5002, '/cart/update'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, change })
        });
        await loadCart();
    } catch (err) {
        console.error('Update qty error:', err);
        showToast('Unable to update cart');
    }
}

async function checkout() {
    const total = document.getElementById('cartTotal').textContent;
    if (total === '₹0') {
        showToast('Your cart is empty!');
        return;
    }
    try {
        await fetch(buildServiceUrl(5002, '/cart/clear'), { method: 'POST' });
        await loadCart();
        toggleCart(false);
        showToast('Order placed successfully!');
    } catch (err) {
        console.error('Checkout error:', err);
        showToast('Checkout failed. Try again.');
    }
}

function toggleCart(forceOpen) {
    const drawer = document.getElementById('cartDrawer');
    const overlay = document.getElementById('cartOverlay');
    const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : !drawer.classList.contains('open');

    drawer.classList.toggle('open', shouldOpen);
    overlay.classList.toggle('hidden', !shouldOpen);
}

function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2500);
}

function bindEvents() {
    document.getElementById('openCartBtn').addEventListener('click', () => toggleCart(true));
    document.getElementById('closeCartBtn').addEventListener('click', () => toggleCart(false));
    document.getElementById('cartOverlay').addEventListener('click', () => toggleCart(false));
    document.getElementById('checkoutBtn').addEventListener('click', checkout);
    document.getElementById('searchInput').addEventListener('input', filterProducts);

    document.querySelectorAll('.cat-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.cat-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            currentCategory = btn.dataset.category || 'All';
            filterProducts();
        });
    });
}

