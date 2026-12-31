import pytest

from app.services.brands import BRANDS, build_context
from app.services.scoring import Signal
from app.services.upi_checks import check_upi

CTX = build_context([(name, domains) for name, domains, _ in BRANDS])


def test_unknown_signal_code_is_rejected():
    with pytest.raises(ValueError, match="Missing category and explanation"):
        Signal("NOT_A_REAL_CODE", 5, "message")


@pytest.mark.parametrize(
    "endpoint,body",
    [
        ("/api/v1/scan/url", {"url": "http://sbi-kyc-verify.example/login"}),
        ("/api/v1/scan/upi", {"payload": "upi://pay?pa=a.b@bank&pn=Example%20Bank%20Refund&am=4999"}),
        ("/api/v1/scan/message", {"text": "URGENT! Share OTP now to update KYC or account will be blocked"}),
    ],
)
def test_every_signal_has_category_and_explanation(client, endpoint, body):
    response = client.post(endpoint, json=body)
    assert response.status_code == 200
    signals = response.json()["signals"]
    assert signals
    for signal in signals:
        assert signal["category"].strip()
        assert signal["explanation"].strip()
        assert signal["explanation"] != signal["message"]


def test_signal_details_are_saved_and_returned_in_history(auth_client, db):
    client, _user = auth_client
    created = client.post("/api/v1/scan/url", json={"url": "http://sbi-kyc-verify.example/login"}).json()
    detail = client.get(f"/api/v1/scans/{created['scan_id']}").json()
    assert detail["signals"][0]["category"]
    assert detail["signals"][0]["explanation"]
    assert detail["signals"][0]["category"] == created["signals"][0]["category"]


def test_feedback_accepts_genuine_and_rejects_safe(auth_client):
    client, _user = auth_client
    scan_id = client.post("/api/v1/scan/url", json={"url": "https://example.com/"}).json()["scan_id"]
    assert client.post(f"/api/v1/scans/{scan_id}/feedback", json={"label": "genuine"}).status_code == 204
    assert client.post(f"/api/v1/scans/{scan_id}/feedback", json={"label": "safe"}).status_code == 422
    assert client.post(f"/api/v1/scans/{scan_id}/feedback", json={"label": "scam"}).status_code == 204


def test_all_builtin_upi_signals_have_metadata():
    signals, _payee = check_upi(
        "upi://pay?pa=not-valid&pn=HDFC%20Bank%20Refund&am=-5&cu=USD&tn=prize&pa=x@y",
        CTX,
    )
    assert signals
    assert all(signal.category and signal.explanation for signal in signals)
