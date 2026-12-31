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


@dataclass(frozen=True)
class Signal:
    code: str
    points: int
    message: str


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
            "severity": severity_for(signal.points),
        }
        for signal in signals
    ]
    return score, verdict, out


def advice_for(verdict: str) -> str:
    return ADVICE.get(verdict, ADVICE["suspicious"])
