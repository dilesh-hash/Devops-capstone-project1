from app import app

def test_get_cart():
    client = app.test_client()
    response = client.get('/cart')
    assert response.status_code == 200
    assert response.get_json()["total"] == 35
