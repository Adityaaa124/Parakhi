import pytest

from app.services.brands import BRANDS, build_context
from app.services.upi_checks import check_upi

CTX = build_context([(name, domains) for name, domains, _ in BRANDS])


def run(payload: str):
    signals, payee = check_upi(payload, CTX)
    return {s.code: s.points for s in signals}, payee


def test_parses_payee_fields():
    codes, payee = run("upi://pay?pa=example.person@bank&pn=Ravi%20Kumar&am=250&cu=INR&tn=Grocery")
    assert payee["id"] == "example.person@bank"
    assert payee["name_in_qr"] == "Ravi Kumar"
    assert payee["amount"] == "250"
    assert "UPI_SENDS_MONEY" in codes
    assert "PAYEE_NAME_UNVERIFIED" in codes
    assert "BRAND_IN_PAYEE_NAME" not in codes
    assert "LARGE_PREFILLED_AMOUNT" not in codes


def test_blueprint_example_flags_brand_name_on_personal_id_and_large_amount():
    codes, payee = run("upi://pay?pa=example.person@bank&pn=Example%20Bank%20Refund&am=4999&cu=INR")
    assert payee["name_in_qr"] == "Example Bank Refund"
    assert codes["LURE_IN_PAYEE_NAME"] == 25
    assert codes["LARGE_PREFILLED_AMOUNT"] == 30
    assert "BRAND_IN_PAYEE_NAME" not in codes


def test_bank_name_in_payee_name_on_non_brand_handle():
    codes, _ = run("upi://pay?pa=some.person@okaxis&pn=HDFC%20Bank%20KYC&am=100")
    assert codes["BRAND_IN_PAYEE_NAME"] == 30


def test_brand_name_on_official_handle_is_not_flagged():
    codes, _ = run("upi://pay?pa=merchant@okhdfcbank&pn=HDFC%20Bank")
    assert "BRAND_IN_PAYEE_NAME" not in codes


def test_repeated_fields_and_non_inr_currency():
    codes, _ = run("upi://pay?pa=a.b@bank&pa=c.d@bank&cu=USD&am=10")
    assert codes["REPEATED_FIELDS"] == 20
    assert codes["NON_INR_CURRENCY"] == 20


def test_invalid_upi_id_and_amount_and_missing_name():
    codes, _ = run("upi://pay?pa=not-a-vpa&am=abc")
    assert codes["INVALID_UPI_ID"] == 40
    assert codes["AMOUNT_INVALID"] == 25
    assert codes["NO_PAYEE_NAME"] == 10


@pytest.mark.parametrize(
    "bad",
    ["", "https://paytm.com", "upi://pay?pn=Ravi", "upi://transfer?pa=a@b", "nothing"],
)
def test_invalid_payloads_raise(bad):
    with pytest.raises(ValueError):
        check_upi(bad, CTX)
