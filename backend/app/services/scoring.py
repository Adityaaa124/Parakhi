from dataclasses import dataclass

from app.schemas.scan import Severity

MAX_SCORE = 100
BLOCKLIST_MIN_SCORE = 80
ML_MAX_POINTS = 30

ADVICE = {
    "no_strong_signs": (
        "No strong warning signs found. This does not mean it is safe: new scams can pass every check. "
        "Verify the sender and the payee before you act."
    ),
    "suspicious": (
        "Be careful. Do not share your OTP, PIN or personal details. Verify the sender through an "
        "official channel before you click or pay."
    ),
    "high_risk": (
        "Do not enter details and do not pay. Report fraud on cybercrime.gov.in or call 1930."
    ),
}

# Every signal code needs a short category and a plain-language explanation.
# Adding a Signal with an unknown code raises an error, so this table stays complete.
SIGNAL_META: dict[str, tuple[str, str]] = {
    # URL address rules
    "NO_HTTPS": ("Connection", "The link is not encrypted. Details you type could be read on the way."),
    "IP_HOST": ("Link", "The link uses a number address. Real services usually use a name."),
    "HIDDEN_ADDRESS": ("Link", "The text before @ hides the real website you would open."),
    "PUNYCODE_DOMAIN": ("Link", "Encoded letters can look like a normal name but point to a different site."),
    "NON_STANDARD_PORT": ("Link", "Normal websites do not use this network port."),
    "UNUSUAL_HOST": ("Link", "The address does not end in a normal domain ending."),
    "VERIFIED_DOMAIN": ("Official site", "The domain is on the verified list for this brand. The page content is still unchecked."),
    "BRAND_LOOKALIKE": ("Link", "A bank or brand name appears on a domain that is not its verified one."),
    "BANK_DOMAIN_UNVERIFIED": ("Link", "It claims to be a bank but is not on the verified bank domain list."),
    "SHORTENER": ("Link", "Short links hide where they lead until you open them."),
    "SUSPICIOUS_TLD": ("Link", "This domain ending is often used by scam sites."),
    "URGENT_PATH": ("Link", "The link address asks you to verify, update or claim something."),
    "HYPHENATED_DOMAIN": ("Link", "Many hyphens are a common trick in copycat sites."),
    "MANY_SUBDOMAINS": ("Link", "Long chains of sub-parts can push the real site name out of view."),
    "LONG_URL": ("Link", "Very long links can hide the real destination."),
    "BLOCKLIST_MATCH": ("Reputation", "This link appears on a known bad link list."),
    # Network checks
    "FETCH_FAILED": ("Network", "The live check did not finish. A missing result is not a clean result."),
    "REDIRECT_OTHER_HOST": ("Network", "The link sends you to a different website than the one shown."),
    "REDIRECT_TO_HTTP": ("Connection", "The link ends on an unencrypted page."),
    "DOMAIN_AGE_UNKNOWN": ("Network", "The domain age could not be checked. Unknown gives no comfort."),
    "NEW_DOMAIN": ("Reputation", "New domains are often used for short scam campaigns."),
    "YOUNG_DOMAIN": ("Reputation", "A young domain has little history to trust."),
    "BAD_CERTIFICATE": ("Connection", "The site's security certificate did not pass the check."),
    # UPI rules
    "UPI_SENDS_MONEY": ("Payment", "Paying sends money out of your account. A UPI PIN is never needed to receive money."),
    "PAYEE_NAME_UNVERIFIED": ("Payment", "The name in a QR is typed by whoever made it. Check the name in your UPI app."),
    "REPEATED_FIELDS": ("Payment", "Repeated fields can make a UPI app read the wrong value."),
    "INVALID_UPI_ID": ("Payment", "The payee UPI ID does not follow the normal format."),
    "NO_PAYEE_NAME": ("Payment", "The QR does not show who will get the money."),
    "BRAND_IN_PAYEE_NAME": ("Payment", "The name mentions a brand, but the UPI ID is not on that brand's official handle."),
    "LURE_IN_PAYEE_NAME": ("Payment", "Refund, prize or help words are common in scam QR names."),
    "LARGE_PREFILLED_AMOUNT": ("Payment", "A large amount is already filled in. Check it before you pay."),
    "PREFILLED_AMOUNT": ("Payment", "An amount is already filled in. Check it before you pay."),
    "AMOUNT_INVALID": ("Payment", "The amount is not a normal number."),
    "NON_INR_CURRENCY": ("Payment", "The QR asks for a currency other than Indian rupees."),
    "LURE_IN_NOTE": ("Payment", "The payment note uses words common in refund or prize scams."),
    "UPI_MANDATE": ("Payment", "An autopay mandate can take repeated debits from your account. Approve it only if you set it up knowingly."),
    # Message rules
    "KYC_EXPIRY": ("Message", "Banks rarely ask for KYC updates through a link in an SMS. Check the bank app yourself."),
    "ACCOUNT_BLOCK_THREAT": ("Message", "A real bank does not block an account at short notice over SMS. This threat pushes you to act before you check."),
    "OTP_REQUEST": ("Message", "No bank, company or officer needs your OTP. Anyone who asks is trying to take your money."),
    "OTP_MENTIONED": ("Message", "An OTP is a one-time code for you only. Never forward it or read it out to anyone."),
    "PIN_REQUEST": ("Message", "Your UPI PIN and CVV are for you only. A real receiver never needs them."),
    "URGENCY": ("Message", "Scammers use time pressure so you do not stop to check."),
    "REWARD_LURE": ("Message", "Unexpected prizes or cashback are a common way to make you click or pay a fee."),
    "LOAN_LURE": ("Message", "Instant loans with no checks often take an advance fee and never pay out."),
    "REFUND_LURE": ("Message", "Refund scams ask for a fee, PIN or OTP to release money that does not exist."),
    "PAYMENT_REQUEST": ("Message", "This message asks you to move money. Check who receives it before you pay."),
    "EXCESSIVE_CAPS": ("Text style", "All-caps text is used to grab attention and rush you."),
    "MANY_EXCLAMATIONS": ("Text style", "Repeated exclamation marks add pressure; real notices rarely use them."),
    "ML_SUSPICIOUS_TEXT": ("Text classifier", "This is one signal only and adds limited points. Rules still lead the result."),
    "APK_FILE": ("Download", "Android app files can install malware that can steal money or read your messages. Do not open or install files from an unknown link or message."),
    "DIGITAL_ARREST": ("Message", "Real police, CBI and customs officers do not demand secrecy or money by phone or message to drop a case. Stop the call and check with an official number."),
    "TEXT_NOT_FULLY_CHECKED": ("Coverage", "The warning checks mainly work on English and some Hindi words. Other scripts can contain scams that these rules may miss."),
}


@dataclass(frozen=True)
class Signal:
    code: str
    points: int
    message: str
    category: str = ""
    explanation: str = ""

    def __post_init__(self) -> None:
        if self.code not in SIGNAL_META:
            raise ValueError(f"Missing category and explanation for signal {self.code}")
        category, explanation = SIGNAL_META[self.code]
        if not self.category:
            object.__setattr__(self, "category", category)
        if not self.explanation:
            object.__setattr__(self, "explanation", explanation)


def severity_for(points: int) -> Severity:
    if points <= 0:
        return "info"
    if points < 15:
        return "low"
    if points < 30:
        return "medium"
    return "high"


def verdict_for(score: int) -> str:
    if score < 30:
        return "no_strong_signs"
    if score < 60:
        return "suspicious"
    return "high_risk"


def combine(signals: list[Signal], *, blocklisted: bool = False) -> tuple[int, str, list[dict]]:
    """Add points (info signals have 0), cap at 100, then pick verdict and severity."""
    total = sum(signal.points for signal in signals if signal.points > 0)
    if blocklisted:
        total = max(total, BLOCKLIST_MIN_SCORE)
    score = max(0, min(MAX_SCORE, total))
    verdict = verdict_for(score)
    out = [
        {
            "code": signal.code,
            "points": signal.points,
            "message": signal.message,
            "category": signal.category,
            "explanation": signal.explanation,
            "severity": severity_for(signal.points),
        }
        for signal in signals
    ]
    return score, verdict, out


def advice_for(verdict: str, *, limited_check: bool = False) -> str:
    if limited_check and verdict == "no_strong_signs":
        return (
            "We could not fully check this text. Most of it is in a script our rules cannot read. "
            "Do not treat this as a clean result. Verify the sender through an official channel."
        )
    return ADVICE.get(verdict, ADVICE["suspicious"])
