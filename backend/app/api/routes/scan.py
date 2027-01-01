from fastapi import APIRouter, Request
from sqlalchemy.orm import Session

from app.api.deps import ApiError, DbSession, OptionalUser
from app.core.config import get_settings
from app.core.rate_limit import SCAN_LIMIT, limiter
from app.ml.predict import predict_scam_probability
from app.repositories import brands as brands_repo
from app.repositories import scans as scans_repo
from app.schemas.scan import (
    MessageScanRequest,
    PayeeOut,
    ScanResult,
    UpiScanRequest,
    UrlScanRequest,
)
from app.services import domain_info
from app.services.message_checks import check_message, extract_urls
from app.services.scoring import Signal, advice_for, combine
from app.services.upi_checks import check_upi
from app.services.url_checks import check_url, normalize_for_hash

router = APIRouter(prefix="/scan", tags=["scan"])


def _result(
    db: Session,
    user,
    kind: str,
    subject: str,
    signals: list[Signal],
    *,
    blocklisted: bool = False,
    payee: dict | None = None,
) -> ScanResult:
    score, verdict, out = combine(signals, blocklisted=blocklisted)
    limited_check = any(signal.code == "TEXT_NOT_FULLY_CHECKED" for signal in signals)
    scan_id = None
    if user is not None:
        scan = scans_repo.create_scan(db, user.id, kind, subject, score, verdict, out)
        scan_id = str(scan.id)
    return ScanResult(
        scan_id=scan_id,
        kind=kind,
        score=score,
        verdict=verdict,
        signals=out,
        advice=advice_for(verdict, limited_check=limited_check),
        payee=PayeeOut(**payee) if payee else None,
    )


@router.post("/url", response_model=ScanResult)
@limiter.limit(SCAN_LIMIT)
async def scan_url(payload: UrlScanRequest, request: Request, db: DbSession, user: OptionalUser):
    ctx = brands_repo.load_brand_context(db)
    try:
        signals, url, registered = check_url(payload.url, ctx)
    except ValueError as exc:
        raise ApiError(422, "VALIDATION_ERROR", str(exc)) from exc

    forms = normalize_for_hash(url)
    blocklisted = brands_repo.is_blocklisted(db, forms)
    if blocklisted:
        signals.append(Signal("BLOCKLIST_MATCH", 80, "This link matches a known bad link list."))

    if get_settings().enable_network_checks:
        net_signals, _fetch = await domain_info.network_signals(url, registered)
        signals.extend(net_signals)

    subject = registered or url[:255]
    return _result(db, user, "url", subject, signals, blocklisted=blocklisted)


@router.post("/upi", response_model=ScanResult)
@limiter.limit(SCAN_LIMIT)
def scan_upi(payload: UpiScanRequest, request: Request, db: DbSession, user: OptionalUser):
    ctx = brands_repo.load_brand_context(db)
    try:
        signals, payee = check_upi(payload.payload, ctx)
    except ValueError as exc:
        raise ApiError(422, "VALIDATION_ERROR", str(exc)) from exc
    return _result(db, user, "upi", "UPI payment QR", signals, payee=payee)


def _message_link_signals(db: Session, ctx, text: str) -> tuple[list[Signal], bool, list[tuple[str, str]]]:
    """Blocklist checks for links in a message, plus URLs for optional network checks."""
    signals: list[Signal] = []
    blocklisted = False
    network_targets: list[tuple[str, str]] = []
    for raw in extract_urls(text):
        try:
            _url_signals, url, registered = check_url(raw, ctx)
        except ValueError:
            continue
        if brands_repo.is_blocklisted(db, normalize_for_hash(url)):
            blocklisted = True
            if not any(s.code == "BLOCKLIST_MATCH" for s in signals):
                signals.append(Signal("BLOCKLIST_MATCH", 80, "A link in the message matches a known bad link list."))
        network_targets.append((url, registered))
    return signals, blocklisted, network_targets


@router.post("/message", response_model=ScanResult)
@limiter.limit(SCAN_LIMIT)
async def scan_message(payload: MessageScanRequest, request: Request, db: DbSession, user: OptionalUser):
    ctx = brands_repo.load_brand_context(db)
    probability = predict_scam_probability(payload.text)
    signals = check_message(payload.text, ctx, scam_probability=probability)
    link_signals, blocklisted, network_targets = _message_link_signals(db, ctx, payload.text)
    seen_codes = {signal.code for signal in signals}
    for signal in link_signals:
        if signal.code not in seen_codes:
            seen_codes.add(signal.code)
            signals.append(signal)
    if get_settings().enable_network_checks:
        for url, registered in network_targets:
            net_signals, _fetch = await domain_info.network_signals(url, registered)
            for signal in net_signals:
                if signal.code in seen_codes:
                    continue
                seen_codes.add(signal.code)
                signals.append(Signal(signal.code, signal.points, "A link in the message: " + signal.message))
    return _result(db, user, "message", "text message", signals, blocklisted=blocklisted)
