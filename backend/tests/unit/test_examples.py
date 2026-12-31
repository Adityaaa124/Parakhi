"""Example tables from blueprint phase 8: at least 20 examples per input type."""

import pytest

from app.services.brands import BRANDS, build_context
from app.services.message_checks import check_message
from app.services.upi_checks import check_upi
from app.services.url_checks import check_url

CTX = build_context([(name, domains) for name, domains, _ in BRANDS])


def url_codes(url: str) -> set[str]:
    signals, _url, _reg = check_url(url, CTX)
    return {s.code for s in signals}


def upi_codes(payload: str) -> set[str]:
    signals, _payee = check_upi(payload, CTX)
    return {s.code for s in signals}


def message_codes(text: str) -> dict[str, int]:
    return {s.code: s.points for s in check_message(text, CTX)}


URL_EXAMPLES = [
    # (url, expected code, should be present)
    ("https://www.hdfcbank.com/personal", "BRAND_LOOKALIKE", False),
    ("https://www.hdfcbank.com/personal", "VERIFIED_DOMAIN", True),
    ("https://www.onlinesbi.sbi/", "BRAND_LOOKALIKE", False),
    ("https://www.onlinesbi.sbi/", "VERIFIED_DOMAIN", True),
    ("https://paytm.com/", "BANK_DOMAIN_UNVERIFIED", False),
    ("https://www.google.com/search?q=hello", "BRAND_LOOKALIKE", False),
    ("https://example.com/page", "NO_HTTPS", False),
    ("https://example.com/page", "BRAND_LOOKALIKE", False),
    ("https://www.example.co.in/page", "UNUSUAL_HOST", False),
    ("https://sub.sub.sub.example.com/", "MANY_SUBDOMAINS", True),
    ("https://a-b-c-d.com/", "HYPHENATED_DOMAIN", True),
    ("https://example.com/" + "a" * 210, "LONG_URL", True),
    ("https://shop.xyz/", "SUSPICIOUS_TLD", True),
    ("http://bit.ly/abc123", "SHORTENER", True),
    ("http://192.168.1.10/login", "IP_HOST", True),
    ("http://user@evil.example/", "HIDDEN_ADDRESS", True),
    ("https://xn--pypal-4ve.com/", "PUNYCODE_DOMAIN", True),
    ("http://example.com:8080/", "NON_STANDARD_PORT", True),
    ("http://sbi-kyc.example/verify", "NO_HTTPS", True),
    ("http://sbi-kyc.example/verify", "BRAND_LOOKALIKE", True),
    ("https://hdfcbank-login.com/", "BRAND_LOOKALIKE", True),
    ("https://secure-bank-kyc.example/verify", "BANK_DOMAIN_UNVERIFIED", True),
    ("https://examplebank.bank.in/login", "BANK_DOMAIN_UNVERIFIED", False),
    ("https://hdfcbannk.com/", "BRAND_LOOKALIKE", True),
    ("https://example.com/login?next=kyc-update", "URGENT_PATH", True),
    ("https://example.com/home", "URGENT_PATH", False),
]


@pytest.mark.parametrize("url,code,present", URL_EXAMPLES)
def test_url_example_table(url, code, present):
    codes = url_codes(url)
    assert (code in codes) is present, f"{url} -> {sorted(codes)}"


UPI_EXAMPLES = [
    ("upi://pay?pa=merchant@okhdfcbank&pn=HDFC%20Bank&am=500&cu=INR", "BRAND_IN_PAYEE_NAME", False),
    ("upi://pay?pa=merchant@okhdfcbank&pn=HDFC%20Bank&am=500&cu=INR", "PREFILLED_AMOUNT", True),
    ("upi://pay?pa=some.person@okaxis&pn=HDFC%20Bank%20KYC&am=100", "BRAND_IN_PAYEE_NAME", True),
    ("upi://pay?pa=example.person@bank&pn=Example%20Bank%20Refund&am=4999&cu=INR", "LURE_IN_PAYEE_NAME", True),
    ("upi://pay?pa=example.person@bank&pn=Example%20Bank%20Refund&am=4999&cu=INR", "LARGE_PREFILLED_AMOUNT", True),
    ("upi://pay?pa=priyanka@bank&pn=Priyanka%20Sharma", "LURE_IN_PAYEE_NAME", False),
    ("upi://pay?pa=ramesh@bank&pn=Ramesh&tn=Refund", "LURE_IN_NOTE", True),
    ("upi://pay?pa=ramesh@bank&pn=Ramesh&tn=Grocery", "LURE_IN_NOTE", False),
    ("upi://pay?pa=a.b@bank&pa=c.d@bank&am=10", "REPEATED_FIELDS", True),
    ("upi://pay?pa=not-a-vpa&am=10", "INVALID_UPI_ID", True),
    ("upi://pay?pa=a.b@bank&am=10", "NO_PAYEE_NAME", True),
    ("upi://pay?pa=a.b@bank&pn=Ravi&am=abc", "AMOUNT_INVALID", True),
    ("upi://pay?pa=a.b@bank&pn=Ravi&am=-5", "AMOUNT_INVALID", True),
    ("upi://pay?pa=a.b@bank&pn=Ravi&am=50&cu=USD", "NON_INR_CURRENCY", True),
    ("upi://pay?pa=a.b@bank&pn=Ravi&am=50&cu=INR", "NON_INR_CURRENCY", False),
    ("upi://pay?pa=a.b@bank&pn=Ravi&am=2500", "LARGE_PREFILLED_AMOUNT", True),
    ("upi://pay?pa=a.b@bank&pn=Ravi&am=250", "LARGE_PREFILLED_AMOUNT", False),
    ("upi://pay?pa=ravi@bank&pn=Ravi", "UPI_SENDS_MONEY", True),
    ("upi://pay?pa=ravi@bank&pn=Ravi", "PAYEE_NAME_UNVERIFIED", True),
    ("upi://pay?pa=ravi@bank&pn=Ravi", "REPEATED_FIELDS", False),
    ("upi://pay?pa=helpdesk@bank&pn=Bank%20Support&am=1", "LURE_IN_PAYEE_NAME", True),
    ("upi://pay?pa=shop@ybl&pn=Corner%20Shop&am=120&cu=INR", "BRAND_IN_PAYEE_NAME", False),
]


@pytest.mark.parametrize("payload,code,present", UPI_EXAMPLES)
def test_upi_example_table(payload, code, present):
    codes = upi_codes(payload)
    assert (code in codes) is present, f"{payload} -> {sorted(codes)}"


MESSAGE_EXAMPLES = [
    ("Your KYC will expire today. Update now at http://sbi-kyc-verify.example/login", "KYC_EXPIRY", True),
    ("Your KYC will expire today. Update now at http://sbi-kyc-verify.example/login", "BRAND_LOOKALIKE", True),
    ("Please share the OTP you received to complete the refund", "OTP_REQUEST", True),
    ("Your OTP is 4821, do not share it with anyone.", "OTP_REQUEST", False),
    ("Your OTP is 4821, do not share it with anyone.", "OTP_MENTIONED", True),
    ("Share your UPI PIN to receive money", "PIN_REQUEST", True),
    ("Never share your UPI PIN with anyone.", "PIN_REQUEST", False),
    ("Account will be blocked within 24 hours, verify now", "ACCOUNT_BLOCK_THREAT", True),
    ("Account will be blocked within 24 hours, verify now", "URGENCY", True),
    ("You have won a lottery, claim now", "REWARD_LURE", True),
    ("Instant loan approved, no documents", "LOAN_LURE", True),
    ("Your refund is pending, click here to claim", "REFUND_LURE", True),
    ("Scan this QR to receive money", "PAYMENT_REQUEST", True),
    ("URGENT!!! ACT NOW AND CLAIM YOUR FREE GIFT", "URGENCY", True),
    ("URGENT!!! ACT NOW AND CLAIM YOUR FREE GIFT", "EXCESSIVE_CAPS", True),
    ("URGENT!!! ACT NOW AND CLAIM YOUR FREE GIFT", "MANY_EXCLAMATIONS", True),
    ("Aapka account abhi band hoga, turant KYC update karein", "KYC_EXPIRY", True),
    ("Aapka account abhi band hoga, turant KYC update karein", "URGENCY", True),
    ("Aapka OTP 4821 hai, ise kisi ko mat batayein", "OTP_REQUEST", False),
    ("Do not share this OTP. Share it with our officer now.", "OTP_REQUEST", True),
    ("Abhishek will call you at 6 pm.", "URGENCY", False),
    ("Hi, can we meet at 5 pm near the library?", "PAYMENT_REQUEST", False),
    ("Your order has been shipped and will be delivered on Friday.", "REWARD_LURE", False),
    ("Meeting moved to 4 pm in the conference room.", "URGENCY", False),
    ("Please find the monthly report attached for your review.", "KYC_EXPIRY", False),
    ("Your OTP for login to our app is 4821 valid for 10 minutes do not share it with anyone", "OTP_REQUEST", False),
]


@pytest.mark.parametrize("text,code,present", MESSAGE_EXAMPLES)
def test_message_example_table(text, code, present):
    codes = message_codes(text)
    assert (code in codes) is present, f"{text} -> {codes}"
