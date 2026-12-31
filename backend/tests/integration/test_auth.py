from fastapi.testclient import TestClient

from app.core.rate_limit import limiter
from app.db.models import Scan, ScanSignal, User
from app.main import create_app


def _client(db):
    limiter.enabled = False
    app = create_app()
    from app.db.session import get_db

    app.dependency_overrides[get_db] = lambda: db
    return TestClient(app)


def _register_and_login(client, email, password="correct horse battery"):
    client.post("/api/v1/auth/register", json={"email": email, "password": password})
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return response


def test_register_is_generic_and_password_min_length(client):
    ok = client.post("/api/v1/auth/register", json={"email": "a@example.com", "password": "short"})
    assert ok.status_code == 422
    first = client.post("/api/v1/auth/register", json={"email": "a@example.com", "password": "correct horse battery"})
    second = client.post("/api/v1/auth/register", json={"email": "a@example.com", "password": "correct horse battery"})
    assert first.status_code == 201 and second.status_code == 201
    assert first.json()["message"] == second.json()["message"]


def test_login_sets_httponly_cookie_and_me_works(client):
    response = _register_and_login(client, "cookie@example.com")
    cookie_header = response.headers.get("set-cookie", "").lower()
    assert "httponly" in cookie_header
    assert "samesite=lax" in cookie_header
    me = client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == "cookie@example.com"


def test_generic_login_error(client):
    client.post("/api/v1/auth/register", json={"email": "g@example.com", "password": "correct horse battery"})
    wrong_password = client.post("/api/v1/auth/login", json={"email": "g@example.com", "password": "wrong password here"})
    unknown_user = client.post("/api/v1/auth/login", json={"email": "nobody@example.com", "password": "wrong password here"})
    assert wrong_password.status_code == 401 and unknown_user.status_code == 401
    assert wrong_password.json() == unknown_user.json()


def test_logout_clears_session(client):
    _register_and_login(client, "out@example.com")
    assert client.post("/api/v1/auth/logout").status_code == 204
    assert client.get("/api/v1/auth/me").status_code == 401


def test_user_b_cannot_read_or_delete_user_a_scan(db):
    client_a = _client(db)
    _register_and_login(client_a, "alice@example.com")
    scan_id = client_a.post("/api/v1/scan/url", json={"url": "https://example.com/"}).json()["scan_id"]
    assert client_a.get(f"/api/v1/scans/{scan_id}").status_code == 200

    client_b = _client(db)
    _register_and_login(client_b, "bob@example.com")
    assert client_b.get(f"/api/v1/scans/{scan_id}").status_code == 404
    assert client_b.delete(f"/api/v1/scans/{scan_id}").status_code == 404
    assert client_b.post(f"/api/v1/scans/{scan_id}/feedback", json={"label": "scam"}).status_code == 404
    assert client_b.get("/api/v1/scans").json()["items"] == []


def test_delete_account_cascades_child_rows(db):
    client = _client(db)
    response = _register_and_login(client, "cascade@example.com")
    user_id = response.json()["id"]
    client.post("/api/v1/scan/url", json={"url": "https://hdfcbannk.com/kyc"})
    assert db.query(Scan).count() == 1
    assert db.query(ScanSignal).count() >= 1

    wrong = client.request("DELETE", "/api/v1/auth/me", json={"password": "not the password"})
    assert wrong.status_code == 401
    deleted = client.request("DELETE", "/api/v1/auth/me", json={"password": "correct horse battery"})
    assert deleted.status_code == 204
    assert db.get(User, __import__("uuid").UUID(user_id)) is None
    assert db.query(Scan).count() == 0
    assert db.query(ScanSignal).count() == 0


def test_expired_session_is_rejected(client, db):
    from datetime import UTC, datetime, timedelta

    from app.core.security import SESSION_COOKIE_NAME, hash_session_token
    from app.db.models import SessionRow

    _register_and_login(client, "expired@example.com")
    token = client.cookies.get(SESSION_COOKIE_NAME)
    row = db.get(SessionRow, hash_session_token(token))
    assert row is not None
    row.expires_at = datetime.now(UTC) - timedelta(minutes=1)
    db.commit()
    assert client.get("/api/v1/auth/me").status_code == 401


def test_password_is_stored_as_argon2id(client, db):
    client.post("/api/v1/auth/register", json={"email": "hash@example.com", "password": "correct horse battery"})
    user = db.query(User).filter(User.email == "hash@example.com").one()
    assert user.password_hash.startswith("$argon2id$")
    assert "correct horse battery" not in user.password_hash
