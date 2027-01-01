"""Message rules plus optional text classifier. Pure functions (classifier is local)."""

import re

from app.services.brands import BrandContext
from app.services.scoring import MAX_SCORE, ML_MAX_POINTS, Signal
from app.services.url_checks import check_url, has_apk_file

_URL_RE = re.compile(r"(?:https?://|www\.)[^\s<>\"']{4,500}", re.IGNORECASE)

_VERBS_SHARE = ("share", "send", "tell", "forward", "enter", "provide", "read", "give", "confirm")
_URGENCY_WORDS = (
    "urgent", "immediately", "within 24 hours", "within 2 hours", "within 48 hours",
    "expiring today", "expires today", "last chance", "act now", "final notice",
    "today itself", "turant", "abhi", "limited time", "asap",
)
_REWARD_WORDS = (
    "lottery", "prize", "cashback", "you have won", "you won", "winner", "jackpot",
    "gift worth", "claim now", "free gift", "lucky draw", "reward points",
)
_LOAN_WORDS = ("instant loan", "pre-approved loan", "loan approved", "personal loan", "loan offer")

_AUTHORITY_CLAIM_RE = re.compile(
    r"\b(?:this is|i am|we are|calling from|from)\s+(?:a\s+|an\s+|the\s+)?"
    r"(?:police|cbi|customs|central bureau of investigation)\b"
    r"|\b(?:police|cbi|customs|central bureau of investigation)\s+"
    r"(?:officer|official|department|team|investigation|case|notice|complaint)\b",
    re.IGNORECASE,
)
_ARREST_THREAT_RE = re.compile(
    r"\b(?:you|your)\b.{0,40}\b(?:arrest|arrested|jail|prison|warrant|fir)\b"
    r"|\b(?:arrest|warrant|fir|case)\b.{0,40}\b(?:against you|in your name|for you)\b"
    r"|\b(?:we will|they will|police will|cbi will|customs will)\s+arrest\b",
    re.IGNORECASE,
)
_SECRECY_RE = re.compile(
    r"\b(?:do not|don't|never)\s+(?:tell|inform|involve)\b.{0,40}\b(?:anyone|anybody|family|police|bank)\b"
    r"|\bkeep\s+(?:this|it)\s+(?:secret|confidential|private|between us)\b"
    r"|\b(?:stay|remain)\s+on\s+(?:the\s+)?(?:call|line)\b"
    r"|\bdo not\s+(?:disconnect|hang up|end the call)\b"
    r"|\b(?:no one|nobody)\s+(?:should|must)\s+know\b",
    re.IGNORECASE,
)
_MONEY_TRANSFER_RE = re.compile(
    r"\b(?:send|transfer|deposit|pay)\b.{0,50}\b"
    r"(?:money|amount|rs|inr|rupees|fee|fine|funds?|balance|account|\d{3,})\b"
    r"|\b(?:rtgs|neft|imps)\b"
    r"|\bpay\s+(?:now|immediately|to unlock|to close)\b",
    re.IGNORECASE,
)


_CLAUSE_SPLIT_RE = re.compile(r"[.!?;\n]+|,\s*|\b(?:but|instead|however|yet|so|then)\b")
_NEGATION_RE = re.compile(
    r"\b(?:do not|don't|never|not to|must not|cannot|can't|should not|shouldn't|will not|won't|"
    r"mat karein|mat karo|mat karna|mat batayein|mat batana|na karein|na karna|nahi karna)\b"
)
_VERB_LIST_RE = re.compile(
    r"^(?:or\s+)?(?:" + "|".join(_VERBS_SHARE) + r")\b.*\b(?:or|and)\s+(?:"
    + "|".join(_VERBS_SHARE) + r")\b"
)


def _has_any(text: str, words: tuple[str, ...]) -> bool:
    """Match whole words or phrases only, so 'abhi' does not match 'Abhishek'."""
    lowered = text.lower()
    for word in words:
        pattern = rf"(?<![a-z0-9]){re.escape(word.lower())}(?![a-z0-9])"
        if re.search(pattern, lowered):
            return True
    return False


def _split_clauses(text: str) -> list[str]:
    """Split text into clauses so a negation only applies inside its own clause."""
    raw_parts = [part.strip() for part in _CLAUSE_SPLIT_RE.split(text) if part and part.strip()]
    clauses: list[str] = []
    for part in raw_parts:
        # Keep verb lists like "do not share, forward or tell your OTP" in one clause.
        if clauses and _VERB_LIST_RE.match(part):
            clauses[-1] = clauses[-1] + " " + part
        else:
            clauses.append(part)
    return clauses


def _asks_to_share(clauses: list[str]) -> bool:
    """True when some clause has a share verb that is not negated in that clause."""
    return any(_has_any(clause, _VERBS_SHARE) and not _NEGATION_RE.search(clause) for clause in clauses)


def _is_mostly_non_latin(text: str) -> bool:
    """True when most letters are outside the Latin script, after removing links."""
    without_urls = _URL_RE.sub(" ", text)
    letters = [ch for ch in without_urls if ch.isalpha()]
    if len(letters) < 4:
        return False
    latin = sum(ch.isascii() for ch in letters)
    return latin * 2 < len(letters)


def extract_urls(text: str, limit: int = 5) -> list[str]:
    urls = []
    for match in _URL_RE.finditer(text):
        url = match.group(0).rstrip(".,;:!?)]}\"'")
        if url and url not in urls:
            urls.append(url)
        if len(urls) >= limit:
            break
    return urls


def check_message(
    text: str,
    ctx: BrandContext,
    scam_probability: float | None = None,
) -> list[Signal]:
    lowered = text.lower()
    signals: list[Signal] = []

    clauses = _split_clauses(lowered)

    kyc_words = ("expire", "expired", "update", "pending", "suspend", "block", "complete", "verify", "valid")
    if _has_any(lowered, ("kyc",)) and _has_any(lowered, kyc_words):
        signals.append(Signal("KYC_EXPIRY", 30, "It says your KYC is expiring or needs an update. Banks do not ask for this by SMS."))

    if re.search(r"\b(account|card|sim|pan)\b.{0,40}\b(blocked|suspended|deactivated|frozen|closed|will be closed)\b", lowered):
        signals.append(Signal("ACCOUNT_BLOCK_THREAT", 20, "It threatens to block your account, card or SIM to make you act fast."))

    otp_words = ("otp", "one time password", "one-time password", "verification code")
    # A warning such as "do not share this OTP" only covers its own clause.
    if _has_any(lowered, otp_words) and _asks_to_share(clauses):
        signals.append(Signal("OTP_REQUEST", 35, "It asks for an OTP. Never share an OTP with anyone."))
    elif _has_any(lowered, ("otp",)) and _has_any(lowered, ("is", "your otp")):
        signals.append(Signal("OTP_MENTIONED", 15, "It mentions an OTP. Do not forward it to anyone."))

    pin_words = ("upi pin", "atm pin", "debit card pin", "cvv", "mpin", "card pin")
    if _has_any(lowered, pin_words) and _asks_to_share(clauses):
        signals.append(Signal("PIN_REQUEST", 35, "It asks for a PIN or CVV. A UPI PIN is never needed to receive money."))

    if _has_any(lowered, _URGENCY_WORDS):
        signals.append(Signal("URGENCY", 15, "It pressures you to act fast."))

    if _has_any(lowered, _REWARD_WORDS):
        signals.append(Signal("REWARD_LURE", 20, "It promises a prize, cashback or reward."))

    if _has_any(lowered, _LOAN_WORDS):
        signals.append(Signal("LOAN_LURE", 15, "It offers an instant or pre-approved loan."))

    if _has_any(lowered, ("refund",)) and _has_any(lowered, ("pending", "process", "claim", "click", "link", "receive", "due", "complete")):
        signals.append(Signal("REFUND_LURE", 20, "It talks about a refund and asks you to click or share details."))

    payment_words = ("send money", "transfer money", "pay now", "scan this qr", "scan the qr", "receive money", "transfer the amount")
    if _has_any(lowered, payment_words):
        signals.append(Signal("PAYMENT_REQUEST", 25, "It asks you to send money or scan a QR. Receiving money never needs a PIN."))

    if has_apk_file(text):
        signals.append(Signal("APK_FILE", 35, "This message includes an Android app file (.apk)."))

    if _AUTHORITY_CLAIM_RE.search(lowered) and (
        _ARREST_THREAT_RE.search(lowered)
        or _SECRECY_RE.search(lowered)
        or _MONEY_TRANSFER_RE.search(lowered)
    ):
        signals.append(
            Signal(
                "DIGITAL_ARREST",
                40,
                "It claims to be police, CBI or customs and uses an arrest threat, secrecy or a money demand.",
            )
        )

    letters = [ch for ch in text if ch.isalpha()]
    if len(letters) > 20 and sum(ch.isupper() for ch in letters) / len(letters) >= 0.6:
        signals.append(Signal("EXCESSIVE_CAPS", 5, "It is written mostly in capital letters, which is common in scam messages."))

    if "!!" in text:
        signals.append(Signal("MANY_EXCLAMATIONS", 5, "It uses many exclamation marks."))

    if _is_mostly_non_latin(text):
        signals.append(
            Signal("TEXT_NOT_FULLY_CHECKED", 0, "Most of the text uses a script our rules cannot read.")
        )

    seen_url_codes: set[str] = {signal.code for signal in signals}
    for url in extract_urls(text):
        try:
            url_signals, _url, _reg = check_url(url, ctx)
        except ValueError:
            continue
        for signal in url_signals:
            if signal.code in seen_url_codes:
                continue
            seen_url_codes.add(signal.code)
            signals.append(Signal(signal.code, signal.points, "The link in the message: " + signal.message))

    if scam_probability is not None and scam_probability >= 0.5:
        points = min(ML_MAX_POINTS, MAX_SCORE, round(scam_probability * ML_MAX_POINTS))
        if points > 0:
            signals.append(
                Signal("ML_SUSPICIOUS_TEXT", points, "The text classifier found patterns common in scam messages.")
            )

    return signals
