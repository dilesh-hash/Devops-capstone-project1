from flask import Flask, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

@app.route('/products', methods=['GET'])
def get_products():
    return jsonify([
        {"id": 1, "name": "DevOps Handbook", "price": 35},
        {"id": 2, "name": "Kubernetes Mug", "price": 15}
    ])

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5001)
