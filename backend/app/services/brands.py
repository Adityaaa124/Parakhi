"""Brand matching context and seed data.

Domains in BRANDS are well-known official domains. Verify each one yourself before
adding more. The list is intentionally small and conservative.
"""

import re
from dataclasses import dataclass, field

# (brand name, official domains, UPI handle suffixes used by the brand)
BRANDS: list[tuple[str, list[str], list[str]]] = [
    ("State Bank of India", ["sbi.co.in", "onlinesbi.sbi", "sbi.bank.in"], ["sbi", "oksbi"]),
    ("HDFC Bank", ["hdfcbank.com", "hdfc.bank.in"], ["hdfcbank", "hdfcbankltd", "okhdfcbank"]),
    ("ICICI Bank", ["icicibank.com", "icici.bank.in"], ["icici", "icicibank", "okicici"]),
    ("Axis Bank", ["axisbank.com"], ["axisb", "axl", "axisbank", "okaxis"]),
    ("Kotak Mahindra Bank", ["kotak.com", "kotakbank.com"], ["kotak"]),
    ("Punjab National Bank", ["pnbindia.in"], ["pnb"]),
    ("Bank of Baroda", ["bankofbaroda.in", "bankofbaroda.co.in"], ["barodabn"]),
    ("Canara Bank", ["canarabank.com"], ["canarabank"]),
    ("Union Bank of India", ["unionbankofindia.co.in"], ["unionbank"]),
    ("Yes Bank", ["yesbank.in"], ["yesbank"]),
    ("IndusInd Bank", ["indusind.com"], ["indus"]),
    ("IDBI Bank", ["idbibank.in"], ["idbi"]),
    ("Federal Bank", ["federalbank.co.in"], ["federal"]),
    ("Airtel Payments Bank", ["airtelpaymentsbank.com"], ["airtel"]),
    ("Paytm", ["paytm.com"], ["paytm"]),
    ("PhonePe", ["phonepe.com"], ["ybl", "ibl", "axl"]),
    ("Google Pay", ["pay.google.com"], ["okaxis", "oksbi", "okhdfcbank", "okicici"]),
    ("Amazon Pay", ["amazon.in", "amazonpay.in"], ["apl", "yapl", "amazonpay"]),
    ("NPCI", ["npci.org.in"], ["npci"]),
    ("Reserve Bank of India", ["rbi.org.in"], []),
    ("SBI Card", ["sbicard.com"], []),
]

# Brand words that are safe to match on their own (>= 3 chars, not generic English words).
_GENERIC_TOKENS = {"bank", "india", "state", "pay", "card", "reserve", "google", "amazon", "union"}

UPI_HANDLE_BRANDS = {name: handles for name, _domains, handles in BRANDS if handles}


def _tokens(text: str) -> set[str]:
    parts = re.split(r"[^a-z0-9]+", text.lower())
    return {p for p in parts if len(p) >= 3}


@dataclass
class BrandContext:
    verified: dict[str, str] = field(default_factory=dict)  # domain -> brand name
    token_to_brand: dict[str, str] = field(default_factory=dict)  # token -> brand name

    def is_verified(self, registered_domain: str) -> str | None:
        return self.verified.get(registered_domain)

    def brand_for_token(self, token: str) -> str | None:
        return self.token_to_brand.get(token)


def build_context(pairs: list[tuple[str, list[str]]]) -> BrandContext:
    ctx = BrandContext()
    for name, domains in pairs:
        for domain in domains:
            ctx.verified[domain.lower().rstrip(".")] = name
        tokens = _tokens(name)
        for domain in domains:
            base = domain.split(".")[0]
            tokens |= _tokens(base)
        for token in tokens:
            if token in _GENERIC_TOKENS:
                continue
            ctx.token_to_brand.setdefault(token, name)
    return ctx
