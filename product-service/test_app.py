from app import app


def test_health():
    client = app.test_client()
    res = client.get('/health')
    assert res.status_code == 200
    assert res.get_json()["status"] == "healthy"


def test_get_products():
    client = app.test_client()
    res = client.get('/products')
    assert res.status_code == 200
    data = res.get_json()
    assert isinstance(data, list)
    assert len(data) == 8
