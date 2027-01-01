import pytest

from app.services.brands import BRANDS, build_context
from app.services.scoring import combine
from app.services.upi_checks import check_upi

CTX = build_context([(name, domains) for name, domains, _ in BRANDS])


def test_mandate_is_parsed_and_gets_repeated_debit_warning():
    signals, payee = check_upi(
        "upi://mandate?pa=example.person@bank&pn=Example%20Bank&am=499&cu=INR",
        CTX,
    )
    codes = {signal.code: signal.points for signal in signals}
    assert payee["id"] == "example.person@bank"
    assert payee["name_in_qr"] == "Example Bank"
    assert codes["UPI_MANDATE"] == 30
    mandate = next(signal for signal in signals if signal.code == "UPI_MANDATE")
    assert "repeated debits" in mandate.message.lower()
    assert "only if you set it up" in mandate.message.lower()
    score, verdict, _out = combine(signals)
    assert score >= 30
    assert verdict in {"suspicious", "high_risk"}


def test_mandate_without_payee_address_is_rejected():
    with pytest.raises(ValueError, match="payee address"):
        check_upi("upi://mandate?pn=Example%20Bank&am=499", CTX)


def test_transfer_link_is_still_rejected():
    with pytest.raises(ValueError, match="supported"):
        check_upi("upi://transfer?pa=example.person@bank", CTX)


def test_api_mandate_returns_warning_and_payee(client):
    response = client.post(
        "/api/v1/scan/upi",
        json={"payload": "upi://mandate?pa=example.person@bank&pn=Example%20Bank&am=499&cu=INR"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["verdict"] in {"suspicious", "high_risk"}
    assert body["payee"]["id"] == "example.person@bank"
    mandate = next(signal for signal in body["signals"] if signal["code"] == "UPI_MANDATE")
    assert mandate["points"] == 30
    assert "repeated debits" in mandate["message"].lower()
    assert "repeated debits" in mandate["explanation"].lower()
