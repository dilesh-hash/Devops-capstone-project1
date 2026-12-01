from app import app


def test_health():
    client = app.test_client()
    res = client.get('/health')
    assert res.status_code == 200
    assert res.get_json()["status"] == "healthy"


def test_cart_flow():
    client = app.test_client()
    client.post('/cart/clear')

    add_res = client.post('/cart/add', json={"id": 1, "name": "Alphonso Mangoes", "price": 450})
    assert add_res.status_code == 200

    cart_res = client.get('/cart')
    data = cart_res.get_json()
    assert data["total_amount"] == 450
    assert data["total_items"] == 1

    client.post('/cart/update', json={"id": 1, "change": 1})
    updated_res = client.get('/cart')
    assert updated_res.get_json()["total_amount"] == 900

    client.post('/cart/clear')
    empty_res = client.get('/cart')
    assert empty_res.get_json()["total_items"] == 0
