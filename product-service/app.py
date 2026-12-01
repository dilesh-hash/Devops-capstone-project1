import os
from flask import Flask, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})  # NOSONAR

GROCERY_PRODUCTS = [
    {
        "id": 1,
        "name": "Organic Alphonso Mangoes",
        "category": "Fruits",
        "price": 450,
        "unit": "1 Dozen",
        "image": "https://unsplash.com",
        "badge": "Bestseller"
    },
    {
        "id": 2,
        "name": "Fresh Farm Tomatoes",
        "category": "Vegetables",
        "price": 40,
        "unit": "1 kg",
        "image": "https://unsplash.com",
        "badge": "Fresh"
    },
    {
        "id": 3,
        "name": "A2 Desi Cow Milk",
        "category": "Dairy",
        "price": 75,
        "unit": "1 Litre",
        "image": "https://unsplash.com",
        "badge": "Organic"
    },
    {
        "id": 4,
        "name": "Whole Wheat Multigrain Bread",
        "category": "Bakery",
        "price": 55,
        "unit": "400g Pack",
        "image": "https://unsplash.com",
        "badge": "Freshly Baked"
    },
    {
        "id": 5,
        "name": "Fresh Baby Spinach",
        "category": "Vegetables",
        "price": 30,
        "unit": "250g Bunch",
        "image": "https://unsplash.com",
        "badge": "Farm Pick"
    },
    {
        "id": 6,
        "name": "Cold Pressed Virgin Coconut Oil",
        "category": "Pantry",
        "price": 320,
        "unit": "500 ml",
        "image": "https://unsplash.com",
        "badge": "100% Pure"
    },
    {
        "id": 7,
        "name": "Kashmiri Red Apples",
        "category": "Fruits",
        "price": 180,
        "unit": "1 kg",
        "image": "https://unsplash.com",
        "badge": "Sweet & Crisp"
    },
    {
        "id": 8,
        "name": "Farm Fresh Paneer",
        "category": "Dairy",
        "price": 110,
        "unit": "200g Block",
        "image": "https://unsplash.com",
        "badge": "High Protein"
    }
]


@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "healthy", "service": "product-service"}), 200


@app.route('/products', methods=['GET'])
def get_products():
    return jsonify(GROCERY_PRODUCTS), 200


if __name__ == '__main__':
    host_ip = os.getenv('APP_HOST', '0.0.0.0')  # NOSONAR
    app.run(host=host_ip, port=5001)
