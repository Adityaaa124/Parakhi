"""UPI string rules. Pure functions: no network and no database access."""

import re
from urllib.parse import parse_qsl, urlsplit

from app.services.brands import _GENERIC_TOKENS, UPI_HANDLE_BRANDS, BrandContext, _tokens
from app.services.scoring import Signal

_VPA_RE = re.compile(r"^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$")
_LURE_WORDS = (
    "kyc", "refund", "lottery", "prize", "loan", "cashback", "reward", "urgent",
    "winner", "gift", "helpdesk", "support", "officer",
)
_AMOUNT_WARN = 2000


def _has_word(text: str, word: str) -> bool:
    return re.search(rf"(?<![a-z0-9]){re.escape(word)}(?![a-z0-9])", text) is not None


def check_upi(raw: str, ctx: BrandContext) -> tuple[list[Signal], dict]:
    """Parse a upi://pay or upi://mandate string and return (signals, payee). Raises ValueError on bad input."""
    text = (raw or "").strip()
    if not text:
        raise ValueError("payload is required")
    parts = urlsplit(text)
    if parts.scheme.lower() != "upi":
        raise ValueError("This is not a UPI link. It must start with upi://.")
    path = (parts.path or "").strip("/").lower()
    netloc = (parts.netloc or "").lower()
    kind = path or netloc
    if (
        (path and path not in {"pay", "mandate"})
        or (netloc and netloc not in {"pay", "mandate"})
        or (path and netloc and path != netloc)
        or not kind
    ):
        raise ValueError(
            "Only UPI payment links (upi://pay) and autopay mandates (upi://mandate) are supported."
        )
    is_mandate = kind == "mandate"

    pairs = parse_qsl(parts.query, keep_blank_values=True)
    keys = [k.lower() for k, _ in pairs]
    params: dict[str, str] = {}
    for key, value in pairs:
        params.setdefault(key.lower(), value.strip())

    payee_id = params.get("pa", "").strip()
    if not payee_id:
        raise ValueError("The UPI link has no payee address (pa).")

    signals: list[Signal] = [
        Signal("UPI_SENDS_MONEY", 0, "This is a payment request. Paying sends money out of your account. A UPI PIN is never needed to receive money."),
        Signal("PAYEE_NAME_UNVERIFIED", 0, "The name in a QR is chosen by whoever made the QR. Confirm the name your UPI app shows before you pay."),
    ]
    if is_mandate:
        signals.append(
            Signal(
                "UPI_MANDATE",
                30,
                "This is an autopay mandate. It can take repeated debits from your account. Approve it only if you set it up yourself.",
            )
        )

    if len(keys) != len(set(keys)):
        signals.append(Signal("REPEATED_FIELDS", 20, "The link repeats some fields, which can trick UPI apps."))

    if not _VPA_RE.match(payee_id):
        signals.append(Signal("INVALID_UPI_ID", 40, "The payee UPI ID does not look valid."))

    handle = payee_id.split("@")[-1].lower() if "@" in payee_id else ""
    name = params.get("pn", "").strip()
    name_lower = name.lower()
    name_tokens = _tokens(name_lower)

    if not name:
        signals.append(Signal("NO_PAYEE_NAME", 10, "The QR has no payee name to show you."))

    mentioned_brand: str | None = None
    for token in name_tokens:
        brand = ctx.brand_for_token(token)
        if brand:
            mentioned_brand = brand
            break
    if mentioned_brand is None:
        for brand in UPI_HANDLE_BRANDS:
            first_word = brand.split(" ")[0].lower()
            if len(first_word) >= 4 and first_word not in _GENERIC_TOKENS and first_word in name_tokens:
                mentioned_brand = brand
                break
    if mentioned_brand is None and any(_has_word(name_lower, word) for word in _LURE_WORDS):
        signals.append(
            Signal("LURE_IN_PAYEE_NAME", 25, "The payee name uses words common in refund or prize scams.")
        )
    if mentioned_brand:
        official = set(UPI_HANDLE_BRANDS.get(mentioned_brand, []))
        if handle not in official:
            signals.append(
                Signal(
                    "BRAND_IN_PAYEE_NAME",
                    30,
                    f"The payee name mentions {mentioned_brand}, but the UPI ID is not on that brand's official handle.",
                )
            )

    amount = params.get("am", "").strip()
    if amount:
        try:
            value = float(amount)
            if value < 0:
                raise ValueError
            if value >= _AMOUNT_WARN:
                signals.append(
                    Signal("LARGE_PREFILLED_AMOUNT", 30, f"The QR is filled in for a large amount (Rs {amount}). Check it before you pay.")
                )
            elif value > 0:
                signals.append(
                    Signal("PREFILLED_AMOUNT", 10, f"The QR is filled in for Rs {amount}. Check the amount before you pay.")
                )
        except ValueError:
            signals.append(Signal("AMOUNT_INVALID", 25, "The amount in the QR is not a normal number."))

    currency = params.get("cu", "").strip().upper()
    if currency and currency != "INR":
        signals.append(Signal("NON_INR_CURRENCY", 20, "The QR asks for a currency other than Indian rupees."))

    note = params.get("tn", "").strip()
    if note and any(_has_word(note.lower(), word) for word in _LURE_WORDS):
        signals.append(Signal("LURE_IN_NOTE", 20, "The payment note uses words common in refund or prize scams."))

    payee = {
        "id": payee_id,
        "name_in_qr": name or None,
        "amount": amount or None,
        "currency": currency or None,
        "note": note or None,
    }
    return signals, payee
