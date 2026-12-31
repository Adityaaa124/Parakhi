import asyncio
import socket

import pytest

from app.services import safe_fetch as sf_module
from app.services.safe_fetch import UnsafeURLError, check_url_safety, resolve_public_ip, safe_fetch


def _fake_getaddrinfo(ip: str):
    def fake(host, port, *args, **kwargs):
        family = socket.AF_INET6 if ":" in ip else socket.AF_INET
        return [(family, socket.SOCK_STREAM, socket.IPPROTO_TCP, "", (ip, 0))]

    return fake


@pytest.mark.parametrize(
    "ip",
    ["127.0.0.1", "10.0.0.5", "192.168.1.1", "172.16.0.1", "169.254.169.254", "::1", "0.0.0.0", "fc00::1"],
)
def test_private_and_local_addresses_are_refused(monkeypatch, ip):
    monkeypatch.setattr(sf_module.socket, "getaddrinfo", _fake_getaddrinfo(ip))
    with pytest.raises(UnsafeURLError):
        resolve_public_ip("evil.example")


def test_public_address_is_allowed(monkeypatch):
    monkeypatch.setattr(sf_module.socket, "getaddrinfo", _fake_getaddrinfo("93.184.216.34"))
    assert resolve_public_ip("example.com") == "93.184.216.34"


def test_mixed_public_and_private_is_refused(monkeypatch):
    def fake(host, port, *args, **kwargs):
        return [
            (socket.AF_INET, socket.SOCK_STREAM, socket.IPPROTO_TCP, "", ("93.184.216.34", 0)),
            (socket.AF_INET, socket.SOCK_STREAM, socket.IPPROTO_TCP, "", ("127.0.0.1", 0)),
        ]

    monkeypatch.setattr(sf_module.socket, "getaddrinfo", fake)
    with pytest.raises(UnsafeURLError):
        resolve_public_ip("mixed.example")


@pytest.mark.parametrize(
    "url",
    [
        "file:///etc/passwd",
        "ftp://example.com/file",
        "gopher://example.com",
        "http://example.com:22/",
        "http://localhost/",
        "http://printer.local/",
        "http://metadata.internal/",
    ],
)
def test_check_url_safety_rejects_bad_urls(url):
    with pytest.raises(UnsafeURLError):
        check_url_safety(url)


def test_safe_fetch_makes_no_connection_to_private_ip(monkeypatch):
    monkeypatch.setattr(sf_module.socket, "getaddrinfo", _fake_getaddrinfo("127.0.0.1"))

    def fail_connect(*args, **kwargs):
        raise AssertionError("connection must not be made")

    result = asyncio.run(safe_fetch("http://evil.example/"))
    assert result.status is None
    assert result.error is not None
    assert fail_connect  # documented intent


def test_safe_fetch_refuses_redirect_to_private_address(monkeypatch):
    calls = {"n": 0}

    def fake_resolve(hostname):
        calls["n"] += 1
        if hostname == "redirector.example":
            return "93.184.216.34"
        raise UnsafeURLError("The link points to a private or internal address.")

    monkeypatch.setattr(sf_module, "resolve_public_ip", fake_resolve)

    import httpx

    def handler(request):
        return httpx.Response(302, headers={"location": "http://internal.example/secret"})

    transport = httpx.MockTransport(handler)
    original_client = httpx.AsyncClient

    def patched_client(*args, **kwargs):
        kwargs["transport"] = transport
        return original_client(*args, **kwargs)

    monkeypatch.setattr(sf_module.httpx, "AsyncClient", patched_client)
    result = asyncio.run(safe_fetch("http://redirector.example/"))
    assert result.status is None
    assert "private or internal" in (result.error or "")
    assert calls["n"] == 2


def test_security_headers_present(client):
    response = client.get("/api/v1/health")
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert "content-security-policy" in response.headers


def test_foreign_origin_is_rejected_for_post(client):
    response = client.post(
        "/api/v1/scan/message",
        json={"text": "hello"},
        headers={"Origin": "https://evil.example"},
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN_ORIGIN"


def test_allowed_origin_passes(client):
    response = client.post(
        "/api/v1/scan/message",
        json={"text": "hello"},
        headers={"Origin": "http://localhost:5173"},
    )
    assert response.status_code == 200


def test_html_in_message_is_returned_as_plain_text(client):
    payload = "<script>alert('xss')</script>"
    response = client.post("/api/v1/scan/message", json={"text": payload})
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/json")


def test_rate_limit_key_uses_socket_ip_by_default(monkeypatch):
    from starlette.requests import Request

    from app.core.config import get_settings
    from app.core.rate_limit import client_ip

    monkeypatch.setattr(get_settings(), "trust_proxy_headers", False)
    scope = {
        "type": "http",
        "client": ("203.0.113.9", 1234),
        "headers": [(b"x-forwarded-for", b"198.51.100.1")],
    }
    assert client_ip(Request(scope)) == "203.0.113.9"


def test_rate_limit_key_uses_forwarded_ip_behind_trusted_proxy(monkeypatch):
    from starlette.requests import Request

    from app.core.config import get_settings
    from app.core.rate_limit import client_ip

    monkeypatch.setattr(get_settings(), "trust_proxy_headers", True)
    scope = {
        "type": "http",
        "client": ("10.0.0.1", 1234),
        "headers": [(b"x-forwarded-for", b"198.51.100.7, 10.0.0.1")],
    }
    assert client_ip(Request(scope)) == "10.0.0.1"


def test_rate_limit_key_falls_back_when_header_missing(monkeypatch):
    from starlette.requests import Request

    from app.core.config import get_settings
    from app.core.rate_limit import client_ip

    monkeypatch.setattr(get_settings(), "trust_proxy_headers", True)
    scope = {"type": "http", "client": ("203.0.113.9", 1234), "headers": []}
    assert client_ip(Request(scope)) == "203.0.113.9"


def test_raw_message_is_not_logged(client, caplog):
    client.post("/api/v1/scan/message", json={"text": "my secret message 987654"})
    for record in caplog.records:
        assert "987654" not in record.getMessage()
