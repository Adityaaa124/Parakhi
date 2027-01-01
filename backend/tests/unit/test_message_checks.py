import pytest

from app.services.brands import BRANDS, build_context
from app.services.message_checks import check_message, extract_urls

CTX = build_context([(name, domains) for name, domains, _ in BRANDS])


def codes_for(text: str, prob: float | None = None) -> dict[str, int]:
    return {s.code: s.points for s in check_message(text, CTX, scam_probability=prob)}


def test_kyc_expiry_message():
    codes = codes_for("Dear customer, your KYC is expiring today. Update now at http://sbi-kyc-verify.example/login")
    assert codes["KYC_EXPIRY"] == 30
    assert "URGENT_PATH" in codes
    assert "BRAND_LOOKALIKE" in codes or "NO_HTTPS" in codes


def test_otp_and_pin_requests():
    assert codes_for("Please share the OTP you received to complete refund")["OTP_REQUEST"] == 35
    assert codes_for("Share your UPI PIN to receive money")["PIN_REQUEST"] == 35


def test_reward_and_loan_and_refund_lures():
    assert codes_for("Congratulations! You have won a lottery prize, claim now")["REWARD_LURE"] == 20
    assert codes_for("Instant loan approved, no documents")["LOAN_LURE"] == 15
    assert codes_for("Your refund is pending, click here to claim")["REFUND_LURE"] == 20


def test_payment_request_and_account_block():
    codes = codes_for("Scan this QR to receive money, account will be blocked today")
    assert codes["PAYMENT_REQUEST"] == 25
    assert codes["ACCOUNT_BLOCK_THREAT"] == 20


def test_normal_message_has_no_risk_points():
    codes = codes_for("Hi, can we meet at 5 pm near the library?")
    assert codes == {}


def test_blueprint_safe_examples():
    for text in [
        "Your OTP is 4821, do not share it with anyone.",
        "Your order will be delivered on Friday. Thank you for your payment.",
        "Meeting moved to 4 pm in the conference room.",
    ]:
        codes = codes_for(text)
        assert codes.get("OTP_REQUEST") is None
        assert codes.get("REWARD_LURE") is None
        assert codes.get("KYC_EXPIRY") is None


def test_otp_request_is_not_suppressed_by_do_not_tell_anyone():
    codes = codes_for("Share your OTP now to unblock account. Do not tell anyone.")
    assert codes["OTP_REQUEST"] == 35


def test_otp_request_after_do_not_tell_anyone_still_counts():
    codes = codes_for("Do not tell anyone. Share your OTP now to unblock account.")
    assert codes["OTP_REQUEST"] == 35


@pytest.mark.parametrize(
    "text",
    [
        "Your OTP is 4821, do not share it with anyone.",
        "Dear Customer, OTP 123456 for a transaction of INR 500 at Amazon. Do not share OTP with anyone.",
        "SBI: OTP 4821 for login. Valid for 10 minutes. Do not share it with anyone.",
        "Aapka OTP 4821 hai, ise kisi ko mat batayein",
    ],
)
def test_genuine_otp_alerts_do_not_raise_otp_request(text):
    codes = codes_for(text)
    assert "OTP_REQUEST" not in codes
    assert "PIN_REQUEST" not in codes
    assert set(codes) <= {"OTP_MENTIONED"}


@pytest.mark.parametrize(
    "text",
    [
        "HDFC Bank: Rs 500 debited from A/c XX1234 at Myntra on 01-01-2027. Not you? Call 18001600.",
        "ICICI Bank: Salary of Rs 25,000 credited to your account XX5678.",
    ],
)
def test_genuine_bank_alerts_have_no_risk_points(text):
    assert codes_for(text) == {}


def test_ml_points_are_capped_at_30():
    codes = codes_for("hi", prob=0.99)
    assert codes["ML_SUSPICIOUS_TEXT"] == 30
    codes_low = codes_for("hi", prob=0.3)
    assert "ML_SUSPICIOUS_TEXT" not in codes_low


def test_url_extraction_strips_trailing_punctuation():
    urls = extract_urls("Click http://evil.example/verify. Or www.bad.example/x, now")
    assert urls == ["http://evil.example/verify", "www.bad.example/x"]


@pytest.mark.parametrize("text", ["<script>alert(1)</script>", "' OR 1=1 --", "a" * 4000])
def test_odd_text_does_not_crash(text):
    assert isinstance(check_message(text, CTX, scam_probability=0.5), list)
