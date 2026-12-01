import os
import json
import redis
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})  # NOSONAR

REDIS_HOST = os.getenv('REDIS_HOST', 'redis')
REDIS_PORT = int(os.getenv('REDIS_PORT', '6379'))
CART_KEY = "freshkart_user_cart"


class CartStorage:
    def __init__(self):
        self.fallback_store = {}
        try:
            self.client = redis.Redis(
                host=REDIS_HOST,
                port=REDIS_PORT,
                decode_responses=True,
                socket_connect_timeout=2
            )
            self.client.ping()
            self.redis_active = True
        except redis.RedisError:
            self.client = None
            self.redis_active = False

    def get_cart(self):
        if self.redis_active:
            try:
                raw = self.client.get(CART_KEY)
                return json.loads(raw) if raw else {}
            except redis.RedisError:
                return self.fallback_store
        return self.fallback_store

    def save_cart(self, cart_data):
        if self.redis_active:
            try:
                self.client.set(CART_KEY, json.dumps(cart_data))
                return
            except redis.RedisError:
                pass
        self.fallback_store = cart_data


storage = CartStorage()


@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        "status": "healthy",
        "service": "cart-service",
        "redis_connected": storage.redis_active
    }), 200


@app.route('/cart', methods=['GET'])
def get_cart():
    cart = storage.get_cart()
    items = list(cart.values())
    total_amount = sum(item['price'] * item['quantity'] for item in items)
    total_items = sum(item['quantity'] for item in items)
    return jsonify({
        "items": items,
        "total_amount": total_amount,
        "total_items": total_items
    }), 200


@app.route('/cart/add', methods=['POST'])
def add_to_cart():
    item = request.get_json(silent=True)
    if not item or 'id' not in item or 'name' not in item or 'price' not in item:
        return jsonify({"error": "Invalid item payload"}), 400

    cart = storage.get_cart()
    item_id = str(item['id'])

    if item_id in cart:
        cart[item_id]['quantity'] += 1
    else:
        cart[item_id] = {
            "id": item['id'],
            "name": item['name'],
            "price": item['price'],
            "unit": item.get('unit', ''),
            "image": item.get('image', ''),
            "quantity": 1
        }

    storage.save_cart(cart)
    return jsonify({"message": "Item added", "cart": list(cart.values())}), 200


@app.route('/cart/update', methods=['POST'])
def update_quantity():
    data = request.get_json(silent=True) or {}
    item_id = str(data.get('id', ''))
    change = int(data.get('change', 0))

    cart = storage.get_cart()
    if item_id in cart:
        cart[item_id]['quantity'] += change
        if cart[item_id]['quantity'] <= 0:
            del cart[item_id]
        storage.save_cart(cart)

    return jsonify({"message": "Cart updated"}), 200


@app.route('/cart/clear', methods=['POST'])
def clear_cart():
    storage.save_cart({})
    return jsonify({"message": "Cart cleared"}), 200


if __name__ == '__main__':
    host_ip = os.getenv('APP_HOST', '0.0.0.0')  # NOSONAR
    app.run(host=host_ip, port=5002)
