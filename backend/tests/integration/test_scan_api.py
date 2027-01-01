from app.db.models import Scan, ScanSignal


def test_health_reports_database(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_url_scan_returns_score_reasons_and_advice(client):
    response = client.post("/api/v1/scan/url", json={"url": "http://examplebank-kyc.example/verify"})
    assert response.status_code == 200
    body = response.json()
    assert body["scan_id"] is None
    assert body["verdict"] == "high_risk"
    assert 60 <= body["score"] <= 100
    codes = {s["code"] for s in body["signals"]}
    assert {"BRAND_LOOKALIKE", "URGENT_PATH", "NO_HTTPS"} <= codes
    assert "1930" in body["advice"]


def test_oversized_url_returns_422_with_error_shape(client):
    response = client.post("/api/v1/scan/url", json={"url": "https://a.com/" + "a" * 5000})
    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert "url" in body["error"]["message"]


def test_missing_url_and_bad_scheme(client):
    assert client.post("/api/v1/scan/url", json={}).status_code == 422
    response = client.post("/api/v1/scan/url", json={"url": "ftp://example.com"})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_message_scan_endpoint(client):
    response = client.post(
        "/api/v1/scan/message",
        json={"text": "Your KYC expired. Share OTP now to update account."},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["kind"] == "message"
    codes = {s["code"] for s in body["signals"]}
    assert {"KYC_EXPIRY", "OTP_REQUEST"} <= codes
    assert "1930" in body["advice"]


def test_oversized_message_returns_422(client):
    response = client.post("/api/v1/scan/message", json={"text": "a" * 4001})
    assert response.status_code == 422


def test_upi_scan_returns_payee(client):
    payload = "upi://pay?pa=example.person@bank&pn=Example%20Bank%20Refund&am=4999&cu=INR"
    response = client.post("/api/v1/scan/upi", json={"payload": payload})
    assert response.status_code == 200
    body = response.json()
    assert body["payee"]["id"] == "example.person@bank"
    assert body["payee"]["name_in_qr"] == "Example Bank Refund"
    assert body["payee"]["amount"] == "4999"
    assert any(s["code"] == "UPI_SENDS_MONEY" for s in body["signals"])


def test_upi_scan_without_payee_returns_422(client):
    response = client.post("/api/v1/scan/upi", json={"payload": "upi://pay?am=10"})
    assert response.status_code == 422


def test_logged_in_scan_saves_scan_and_signals_together(auth_client, db):
    client, user = auth_client
    response = client.post("/api/v1/scan/url", json={"url": "https://hdfcbannk.com/kyc"})
    assert response.status_code == 200
    body = response.json()
    assert body["scan_id"] is not None
    scan = db.get(Scan, __import__("uuid").UUID(body["scan_id"]))
    assert scan is not None
    assert scan.user_id == __import__("uuid").UUID(user["id"])
    assert scan.subject == "hdfcbannk.com"
    assert len(scan.signals) == len(body["signals"])
    assert db.query(ScanSignal).filter(ScanSignal.scan_id == scan.id).count() == len(body["signals"])


def test_anonymous_scan_is_not_saved(client):
    response = client.post("/api/v1/scan/message", json={"text": "hello there"})
    assert response.status_code == 200
    assert response.json()["scan_id"] is None


def test_history_shows_only_redacted_subject(auth_client, db):
    client, _user = auth_client
    secret_url = "https://secret-shop.example/account?token=abc123"
    client.post("/api/v1/scan/url", json={"url": secret_url})
    client.post("/api/v1/scan/message", json={"text": "my private message text"})
    response = client.get("/api/v1/scans")
    assert response.status_code == 200
    items = response.json()["items"]
    assert len(items) == 2
    subjects = {item["subject"] for item in items}
    assert "secret-shop.example" in subjects
    assert "text message" in subjects
    assert all("private message" not in item["subject"] for item in items)


def test_history_requires_login(client):
    assert client.get("/api/v1/scans").status_code == 401
    assert client.get("/api/v1/scans").json()["error"]["code"] == "UNAUTHENTICATED"


def test_history_pagination_limit(client, auth_client):
    client, _ = auth_client
    assert client.get("/api/v1/scans?limit=51").status_code == 422
    assert client.get("/api/v1/scans?limit=50").status_code == 200


def test_scan_detail_and_delete(client, auth_client):
    client, _ = auth_client
    scan_id = client.post("/api/v1/scan/url", json={"url": "https://example.com/"}).json()["scan_id"]
    detail = client.get(f"/api/v1/scans/{scan_id}")
    assert detail.status_code == 200
    assert detail.json()["id"] == scan_id
    assert "advice" in detail.json()
    assert client.delete(f"/api/v1/scans/{scan_id}").status_code == 204
    assert client.get(f"/api/v1/scans/{scan_id}").status_code == 404


def test_feedback_validation(client, auth_client):
    client, _ = auth_client
    scan_id = client.post("/api/v1/scan/url", json={"url": "https://example.com/"}).json()["scan_id"]
    assert client.post(f"/api/v1/scans/{scan_id}/feedback", json={"label": "scam"}).status_code == 204
    assert client.post(f"/api/v1/scans/{scan_id}/feedback", json={"label": "maybe"}).status_code == 422


def test_bad_scan_id_returns_404(client, auth_client):
    client, _ = auth_client
    assert client.get("/api/v1/scans/not-a-uuid").status_code == 404


def test_history_flags_saved_limited_check_messages(auth_client, monkeypatch):
    from app.api.routes import scan as scan_route

    monkeypatch.setattr(scan_route, "predict_scam_probability", lambda _text: None)
    client, _user = auth_client
    limited = client.post(
        "/api/v1/scan/message",
        json={"text": "आपका खाता बंद हो जाएगा। तुरंत केवाईसी अपडेट करें।"},
    ).json()
    mixed = client.post(
        "/api/v1/scan/message",
        json={
            "text": "आपका खाता बंद हो जाएगा। तुरंत यह लिंक खोलें http://sbi-kyc-verify.example/login"
        },
    ).json()
    normal = client.post(
        "/api/v1/scan/message",
        json={"text": "Your OTP is 4821, do not share it with anyone."},
    ).json()

    assert limited["verdict"] == "no_strong_signs"
    assert mixed["verdict"] in {"suspicious", "high_risk"}
    response = client.get("/api/v1/scans")
    assert response.status_code == 200
    items = {item["id"]: item for item in response.json()["items"]}
    assert items[limited["scan_id"]]["limited_check"] is True
    assert items[mixed["scan_id"]]["limited_check"] is True
    assert items[mixed["scan_id"]]["verdict"] == mixed["verdict"]
    assert items[normal["scan_id"]]["limited_check"] is False
