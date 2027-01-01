"""URL string rules. Pure functions: no network and no database access."""

import ipaddress
import re
from urllib.parse import SplitResult, urlsplit

import tldextract
from rapidfuzz import fuzz

from app.services.brands import BrandContext
from app.services.scoring import Signal

_extract = tldextract.TLDExtract(suffix_list_urls=())  # offline bundled suffix list

SHORTENERS = {
    "bit.ly", "tinyurl.com", "t.co", "goo.gl", "rb.gy", "cutt.ly", "is.gd",
    "shorturl.at", "t.ly", "rebrand.ly", "tiny.cc", "ow.ly", "buff.ly", "lnkd.in",
}

SUSPICIOUS_TLDS = {
    "xyz", "top", "club", "online", "site", "live", "icu", "buzz", "rest", "cam",
    "tk", "ml", "ga", "cf", "gq", "work", "click", "fit", "loan", "vip", "shop",
    "monster", "sbs", "cyou", "quest",
}

URGENT_WORDS = (
    "verify", "kyc", "update", "login", "signin", "secure", "account", "refund",
    "otp", "pan", "aadhaar", "netbanking", "wallet", "reward", "claim", "suspend",
    "blocked", "expire", "expired", "unblock", "recover", "reactivate", "gift",
)

_SCHEME_RE = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*://")
_APK_FILE_RE = re.compile(r"(?<![a-z0-9])[a-z0-9][a-z0-9_-]*\.apk(?![a-z0-9])", re.IGNORECASE)


def has_apk_file(text: str) -> bool:
    """True when text contains a .apk file name, not a plain word like 'apk'."""
    return _APK_FILE_RE.search(text) is not None


def normalize_url(raw: str) -> tuple[str, SplitResult]:
    """Return (normalized_url, split) or raise ValueError for links we cannot check."""
    text = (raw or "").strip()
    if not text:
        raise ValueError("url is required")
    if any(ch.isspace() for ch in text):
        raise ValueError("The link must not contain spaces.")
    if not _SCHEME_RE.match(text):
        # Reject other schemes without // such as javascript:, mailto:, data:
        if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", text) and not text.lower().startswith(("http:", "https:")):
            raise ValueError("Only http and https links can be checked.")
        text = "http://" + text.lstrip("/")
    try:
        parts = urlsplit(text)
    except ValueError as exc:
        raise ValueError("This is not a valid link.") from exc
    scheme = parts.scheme.lower()
    if scheme not in ("http", "https"):
        raise ValueError("Only http and https links can be checked.")
    hostname = (parts.hostname or "").lower().rstrip(".")
    if not hostname:
        raise ValueError("The link has no website address.")
    if hostname == "localhost":
        raise ValueError("Local addresses cannot be checked.")
    if len(hostname) > 253:
        raise ValueError("The website address is too long.")
    return text, parts


def extract_host(raw: str) -> str:
    _url, parts = normalize_url(raw)
    return (parts.hostname or "").lower().rstrip(".")


def registered_domain(hostname: str) -> tuple[str, str, str]:
    """Return (registered_domain, suffix, subdomain).

    .bank.in is a restricted registry zone, not in the public suffix list, so handle it here.
    """
    if hostname == "bank.in" or (hostname.endswith(".bank.in") and hostname.count(".") >= 2):
        labels = hostname.split(".")
        reg = ".".join(labels[-3:])
        sub = ".".join(labels[:-3])
        return reg, "bank.in", sub
    ext = _extract(hostname)
    if not ext.domain or not ext.suffix:
        return hostname, "", ""
    return f"{ext.domain}.{ext.suffix}", ext.suffix, ext.subdomain


def normalize_for_hash(raw: str) -> list[str]:
    """Forms of a URL used for blocklist lookup: the normalized URL and its domain."""
    try:
        url, parts = normalize_url(raw)
    except ValueError:
        return []
    host = (parts.hostname or "").lower().rstrip(".")
    reg, _suffix, _sub = registered_domain(host)
    return [url, host, reg]


def _is_ip(hostname: str) -> bool:
    try:
        ipaddress.ip_address(hostname)
        return True
    except ValueError:
        return False


def _looks_like_brand(hostname: str, reg_domain: str, ctx: BrandContext) -> str | None:
    labels = [p for p in re.split(r"[.\-]", hostname) if p]
    for label in labels:
        if len(label) < 3:
            continue
        brand = ctx.brand_for_token(label)
        if brand:
            return brand
    # Brand token inside a longer label, for example "sbic0nline" or "paytmcare".
    base = reg_domain.split(".")[0]
    compact = base.replace("-", "")
    for token, brand in ctx.token_to_brand.items():
        if len(token) >= 3 and token in compact and len(compact) >= len(token):
            return brand
    for label in labels:
        if len(label) < 4:
            continue
        for token, brand in ctx.token_to_brand.items():
            if len(token) < 4:
                continue
            if fuzz.ratio(label, token) >= 88:
                return brand
    # A label that ends with "bank" claims to be a bank without being a verified domain.
    for label in labels:
        if label.endswith("bank") and len(label) > 4:
            return "a bank"
    return None


def check_url(raw: str, ctx: BrandContext) -> tuple[list[Signal], str, str]:
    """Run all string rules on a URL.

    Returns (signals, normalized_url, registered_domain). Raises ValueError on bad input.
    """
    url, parts = normalize_url(raw)
    hostname = (parts.hostname or "").lower().rstrip(".")
    signals: list[Signal] = []

    if parts.scheme.lower() == "http":
        signals.append(Signal("NO_HTTPS", 10, "The connection is not encrypted (http, not https)."))

    if _is_ip(hostname):
        signals.append(Signal("IP_HOST", 30, "The link uses a raw number address instead of a website name."))
        return signals, url, hostname

    if parts.username is not None or "@" in parts.netloc:
        signals.append(Signal("HIDDEN_ADDRESS", 25, "The part before @ hides the real website."))

    if "xn--" in hostname or any(ord(ch) > 127 for ch in hostname):
        signals.append(Signal("PUNYCODE_DOMAIN", 25, "The address uses special encoded characters that can look like normal letters."))

    if parts.port not in (None, 80, 443):
        signals.append(Signal("NON_STANDARD_PORT", 10, "The link uses an unusual network port."))

    reg, suffix, subdomain = registered_domain(hostname)
    if not suffix:
        signals.append(Signal("UNUSUAL_HOST", 30, "The address has no normal domain ending."))

    verified_brand = ctx.is_verified(reg)
    if verified_brand:
        signals.append(Signal("VERIFIED_DOMAIN", 0, f"This is a verified official domain for {verified_brand}."))
    else:
        brand = _looks_like_brand(hostname, reg, ctx)
        if brand:
            if brand == "a bank":
                message = "The address uses a bank name but is not its verified domain."
            else:
                message = f"The address imitates {brand} but is not its verified domain."
            signals.append(Signal("BRAND_LOOKALIKE", 35, message))
        claims_bank = "bank" in re.split(r"[.\-]", hostname) or "bank" in reg.split(".")[0]
        if claims_bank and not reg.endswith(".bank.in"):
            signals.append(
                Signal(
                    "BANK_DOMAIN_UNVERIFIED",
                    25,
                    "The address uses 'bank' but is not on the verified bank domain list.",
                )
            )

    if hostname in SHORTENERS or reg in SHORTENERS:
        signals.append(Signal("SHORTENER", 20, "The link uses a shortener that hides the real destination."))

    if suffix in SUSPICIOUS_TLDS:
        signals.append(Signal("SUSPICIOUS_TLD", 10, "The domain ending is often used by scam sites."))

    path_and_query = (parts.path + "?" + parts.query).lower()
    if has_apk_file(hostname + path_and_query):
        signals.append(Signal("APK_FILE", 35, "The link points to an Android app file (.apk)."))

    for word in URGENT_WORDS:
        if word in path_and_query:
            signals.append(Signal("URGENT_PATH", 15, "The link asks you to verify or update details."))
            break

    if reg.split(".")[0].count("-") >= 2:
        signals.append(Signal("HYPHENATED_DOMAIN", 10, "The domain name has several hyphens, a common trick in fake sites."))

    if subdomain and len([p for p in subdomain.split(".") if p]) >= 3:
        signals.append(Signal("MANY_SUBDOMAINS", 10, "The address has many sub-parts, which can hide the real site."))

    if len(url) > 200:
        signals.append(Signal("LONG_URL", 10, "The link is unusually long."))

    return signals, url, reg
