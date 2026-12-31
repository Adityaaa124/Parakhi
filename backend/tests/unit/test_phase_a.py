import asyncio
import hashlib
import socket

import httpx

from app.services import domain_info
from app.services import safe_fetch as sf_module
from app.services.brands import BRANDS, build_context
from app.services.message_checks import _has_any, check_message
from app.services.scoring import Signal
from app.services.upi_checks import check_upi
from app.services.url_checks import normalize_for_hash

CTX = build_context([(name, domains) for name, domains, _ in BRANDS])


def message_codes(text: str) -> dict[str, int]:
    return {s.code: s.points for s in check_message(text, CTX)}


# 1. Negation applies only to its own clause.


def test_negation_in_first_sentence_does_not_cancel_later_request():
    codes = message_codes("Do not share this OTP with anyone. Share it with our officer now.")
    assert codes.get("OTP_REQUEST") == 35


def test_negation_before_but_does_not_cancel_request_after_but():
    codes = message_codes("Never share your OTP with anyone, but share it with our support team.")
    assert codes.get("OTP_REQUEST") == 35


def test_negation_with_instead_does_not_cancel_request():
    codes = message_codes("We will never ask for your OTP. Instead send the OTP you received.")
    assert codes.get("OTP_REQUEST") == 35


def test_real_otp_warning_still_has_no_request():
    assert "OTP_REQUEST" not in message_codes("Your OTP is 4821, do not share it with anyone.")
    assert "OTP_REQUEST" not in message_codes("Never share your OTP, PIN or CVV with anyone.")
    assert "OTP_REQUEST" not in message_codes("Do not share, forward or tell your OTP to anyone.")


# 2. Word-boundary keyword matching.


def test_has_any_uses_word_boundaries():
    assert _has_any("abhishek", ("abhi",)) is False
    assert _has_any("already", ("read",)) is False
    assert _has_any("this", ("is",)) is False
    assert _has_any("abhi, call now", ("abhi",)) is True
    assert _has_any("please read this", ("read",)) is True


def test_abhi_inside_a_name_does_not_trigger_urgency():
    assert "URGENCY" not in message_codes("Abhishek will call you at 6 pm.")


def test_lure_words_use_word_boundaries_in_upi():
    signals, _ = check_upi("upi://pay?pa=priyanka@bank&pn=Priyanka%20Sharma&tn=Thanks", CTX)
    codes = {s.code for s in signals}
    assert "LURE_IN_PAYEE_NAME" not in codes
    assert "LURE_IN_NOTE" not in codes


# 3. Safe fetch connects to the checked IP with the real Host and SNI.


def test_safe_fetch_connects_to_validated_ip_not_dns_again(monkeypatch):
    lookups = {"n": 0}

    def fake_getaddrinfo(host, port, *args, **kwargs):
        lookups["n"] += 1
        # Second lookup would simulate DNS rebinding to a private address.
        ip = "93.184.216.34" if lookups["n"] == 1 else "127.0.0.1"
        return [(socket.AF_INET, socket.SOCK_STREAM, socket.IPPROTO_TCP, "", (ip, 0))]

    monkeypatch.setattr(sf_module.socket, "getaddrinfo", fake_getaddrinfo)
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["host"] = request.url.host
        seen["host_header"] = request.headers.get("host")
        seen["sni"] = request.extensions.get("sni_hostname")
        return httpx.Response(200, text="ok")

    transport = httpx.MockTransport(handler)
    original_client = httpx.AsyncClient

    def patched_client(*args, **kwargs):
        kwargs["transport"] = transport
        return original_client(*args, **kwargs)

    monkeypatch.setattr(sf_module.httpx, "AsyncClient", patched_client)
    result = asyncio.run(sf_module.safe_fetch("https://bank.example/account"))
    assert result.status == 200
    assert result.error is None
    assert lookups["n"] == 1
    assert seen["host"] == "93.184.216.34"
    assert seen["host_header"] == "bank.example"
    assert seen["sni"] == "bank.example"


# 4. TLS check uses the public-IP guard and the real hostname.


def test_tls_valid_refuses_non_public_host_and_never_connects(monkeypatch):
    def fake_resolve(hostname):
        raise sf_module.UnsafeURLError("blocked")

    def fail_connect(*args, **kwargs):
        raise AssertionError("must not open a socket")

    monkeypatch.setattr(domain_info, "resolve_public_ip", fake_resolve)
    monkeypatch.setattr(domain_info.socket, "create_connection", fail_connect)
    assert domain_info.tls_valid("internal.example") is None


def test_tls_valid_connects_to_checked_ip_with_real_hostname(monkeypatch):
    calls = {}

    class FakeContext:
        def wrap_socket(self, sock, server_hostname=None):
            calls["server_hostname"] = server_hostname
            return sock

    class FakeSock:
        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

    def fake_connect(address, timeout=None):
        calls["address"] = address
        return FakeSock()

    monkeypatch.setattr(domain_info, "resolve_public_ip", lambda host: "93.184.216.34")
    monkeypatch.setattr(domain_info.socket, "create_connection", fake_connect)
    monkeypatch.setattr(domain_info.ssl, "create_default_context", lambda: FakeContext())
    assert domain_info.tls_valid("login.bank.example") is True
    assert calls["address"] == ("93.184.216.34", 443)
    assert calls["server_hostname"] == "login.bank.example"


def test_network_signals_checks_certificate_for_actual_hostname(monkeypatch):
    seen = {}

    async def fake_fetch(url):
        return sf_module.FetchResult(200, url, 0)

    async def fake_age(registered):
        return 400

    def fake_tls(hostname):
        seen["hostname"] = hostname
        return True

    monkeypatch.setattr(domain_info, "safe_fetch", fake_fetch)
    monkeypatch.setattr(domain_info, "domain_age_days", fake_age)
    monkeypatch.setattr(domain_info, "tls_valid", fake_tls)
    asyncio.run(domain_info.network_signals("https://login.hdfcbank.com/account", "hdfcbank.com"))
    assert seen["hostname"] == "login.hdfcbank.com"


# 5. Links in messages get blocklist and optional network checks.


def test_message_with_blocklisted_link_gets_blocklist_signal(client, db):
    from app.db.models import BlocklistEntry

    url = "http://bad-link.example/kyc"
    forms = set(normalize_for_hash(url))
    for form in forms:
        db.add(BlocklistEntry(url_hash=hashlib.sha256(form.encode()).hexdigest(), source="test"))
    db.commit()

    response = client.post("/api/v1/scan/message", json={"text": f"Update KYC now: {url}"})
    assert response.status_code == 200
    body = response.json()
    assert "BLOCKLIST_MATCH" in {s["code"] for s in body["signals"]}
    assert body["score"] >= 80
    assert body["verdict"] == "high_risk"


def test_message_with_link_runs_network_checks_when_enabled(client, monkeypatch):
    from app.core.config import get_settings

    seen = {}

    async def fake_network_signals(url, registered):
        seen["url"] = url
        seen["registered"] = registered
        return [Signal("NEW_DOMAIN", 25, "The domain is very new.")], None

    from app.api.routes import scan as scan_route

    monkeypatch.setattr(get_settings(), "enable_network_checks", True)
    monkeypatch.setattr(scan_route.domain_info, "network_signals", fake_network_signals)
    response = client.post(
        "/api/v1/scan/message",
        json={"text": "Please check http://new-site.example/login today"},
    )
    assert response.status_code == 200
    body = response.json()
    assert any(s["code"] == "NEW_DOMAIN" for s in body["signals"])
    assert seen["url"] == "http://new-site.example/login"
    assert seen["registered"] == "new-site.example"
