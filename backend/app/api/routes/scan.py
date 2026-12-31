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
from app.services.message_checks import check_message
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
        advice=advice_for(verdict),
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


@router.post("/message", response_model=ScanResult)
@limiter.limit(SCAN_LIMIT)
def scan_message(payload: MessageScanRequest, request: Request, db: DbSession, user: OptionalUser):
    ctx = brands_repo.load_brand_context(db)
    probability = predict_scam_probability(payload.text)
    signals = check_message(payload.text, ctx, scam_probability=probability)
    return _result(db, user, "message", "text message", signals)
