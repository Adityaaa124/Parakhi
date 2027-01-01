import pytest

from app.services.brands import BRANDS, build_context
from app.services.url_checks import check_url, normalize_url, registered_domain

CTX = build_context([(name, domains) for name, domains, _ in BRANDS])


def codes_for(url: str) -> set[str]:
    signals, _url, _reg = check_url(url, CTX)
    return {signal.code for signal in signals}


@pytest.mark.parametrize(
    "url",
    [
        "https://www.onlinesbi.sbi/",
        "https://www.hdfcbank.com/personal",
        "https://paytm.com/",
        "https://www.google.com/search?q=hello",
    ],
)
def test_official_or_normal_domains_have_no_lookalike(url):
    codes = codes_for(url)
    assert "BRAND_LOOKALIKE" not in codes
    assert "BANK_DOMAIN_UNVERIFIED" not in codes


def test_official_domain_gets_verified_info_signal():
    codes = codes_for("https://www.hdfcbank.com/")
    assert "VERIFIED_DOMAIN" in codes


@pytest.mark.parametrize(
    "url",
    [
        "https://hdfc.bank.in/",
        "https://www.hdfc.bank.in/personal",
        "https://icici.bank.in/",
        "https://www.icici.bank.in/",
        "https://sbi.bank.in/",
        "https://www.sbi.bank.in/",
        "https://onlinesbi.sbi.bank.in/",
    ],
)
def test_verified_official_bank_in_domains_are_not_flagged_as_lookalike(url):
    codes = codes_for(url)
    assert "VERIFIED_DOMAIN" in codes
    assert "BRAND_LOOKALIKE" not in codes
    assert "BANK_DOMAIN_UNVERIFIED" not in codes


@pytest.mark.parametrize(
    "url",
    [
        "https://examplebank.bank.in/login",
        "https://not-sbi.bank.in/",
        "https://hdfc.bank.in.evil.example/",
    ],
)
def test_other_bank_in_domains_are_not_trusted_automatically(url):
    assert "VERIFIED_DOMAIN" not in codes_for(url)


def test_brand_name_on_another_bank_in_domain_is_still_a_lookalike():
    codes = codes_for("https://hdfcbank.bank.in/")
    assert "BRAND_LOOKALIKE" in codes
    assert "VERIFIED_DOMAIN" not in codes


@pytest.mark.parametrize(
    "domain",
    [domain for _name, domains, _handles in BRANDS for domain in domains if domain.endswith(".bank.in")],
)
def test_every_declared_bank_in_domain_is_verified(domain):
    codes = codes_for(f"https://{domain}/")
    assert "VERIFIED_DOMAIN" in codes
    assert "BRAND_LOOKALIKE" not in codes


@pytest.mark.parametrize(
    "url",
    [
        "https://indianbank-kyc.com/",
        "https://centralbank-login.com/",
        "https://ucobank-kyc.com/",
        "https://iob-verify.com/",
        "https://jkb-kyc.com/",
    ],
)
def test_new_bank_name_lookalikes_are_flagged(url):
    assert "BRAND_LOOKALIKE" in codes_for(url)


@pytest.mark.parametrize(
    "url",
    [
        "https://indian.com/",
        "https://central.com/",
        "https://city.com/",
        "https://south.com/",
        "https://post.com/",
        "https://payments.com/",
        "https://karnataka.com/",
    ],
)
def test_common_words_do_not_become_bank_lookalikes(url):
    assert "BRAND_LOOKALIKE" not in codes_for(url)


@pytest.mark.parametrize(
    "url",
    [
        "http://examplebank-kyc.example/verify",
        "http://hdfcbank.in/verify",
        "https://hdfcbank-login.com/",
        "https://sbic0nline.com/",
        "https://secure-paytm.top/",
        "http://192.168.1.10/login",
        "http://user@evil.example/",
        "https://xn--pypal-4ve.com/",
        "http://bit.ly/abc123",
    ],
)
def test_bad_examples_raise_expected_signals(url):
    codes = codes_for(url)
    assert codes - {"NO_HTTPS", "VERIFIED_DOMAIN"}, f"no signal for {url}"
    assert "BRAND_LOOKALIKE" in codes or codes & {
        "IP_HOST", "HIDDEN_ADDRESS", "PUNYCODE_DOMAIN", "SHORTENER", "BANK_DOMAIN_UNVERIFIED",
        "SUSPICIOUS_TLD",
    }


def test_one_letter_change_of_brand_domain_flags_lookalike():
    # "hdfcbank" -> "hdfcbannk" (one letter changed)
    assert "BRAND_LOOKALIKE" in codes_for("https://hdfcbannk.com/")


def test_plain_example_gets_no_strong_signals():
    codes = codes_for("https://example.com/page")
    assert "BRAND_LOOKALIKE" not in codes
    assert "NO_HTTPS" not in codes


def test_urgent_path_and_no_https_on_example_from_blueprint():
    codes = codes_for("http://examplebank-kyc.example/verify")
    assert {"NO_HTTPS", "URGENT_PATH", "BANK_DOMAIN_UNVERIFIED"} <= codes


def test_registered_domain_handles_co_in_and_bank_in():
    assert registered_domain("www.example.co.in")[0] == "example.co.in"
    assert registered_domain("net.examplebank.bank.in")[0] == "examplebank.bank.in"
    assert registered_domain("onlinesbi.sbi.bank.in")[0] == "sbi.bank.in"


@pytest.mark.parametrize("bad", ["", "   ", "ftp://example.com", "javascript:alert(1)", "http://a b.com"])
def test_invalid_urls_are_rejected(bad):
    with pytest.raises(ValueError):
        normalize_url(bad)
