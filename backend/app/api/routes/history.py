import uuid
from datetime import UTC

from fastapi import APIRouter, Query, Response

from app.api.deps import ApiError, CurrentUser, DbSession
from app.repositories import scans as scans_repo
from app.schemas.scan import (
    FeedbackRequest,
    ScanDetail,
    ScanListResponse,
    ScanSummary,
    SignalOut,
)
from app.services.scoring import advice_for, severity_for

router = APIRouter(prefix="/scans", tags=["history"])


def _iso(dt) -> str:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return dt.isoformat()


def _summary(scan) -> ScanSummary:
    return ScanSummary(
        id=str(scan.id),
        kind=scan.kind,
        subject=scan.subject,
        score=scan.score,
        verdict=scan.verdict,
        limited_check=any(signal.code == "TEXT_NOT_FULLY_CHECKED" for signal in scan.signals),
        created_at=_iso(scan.created_at),
    )


def _parse_id(scan_id: str) -> uuid.UUID:
    try:
        return uuid.UUID(scan_id)
    except ValueError as exc:
        raise ApiError(404, "NOT_FOUND", "Scan not found.") from exc


def _owned_scan(db, user, scan_id: str):
    scan = scans_repo.get_scan(db, user.id, _parse_id(scan_id))
    if scan is None:
        # 404 for other users' records too: do not reveal that the record exists.
        raise ApiError(404, "NOT_FOUND", "Scan not found.")
    return scan


@router.get("", response_model=ScanListResponse)
def list_scans(
    user: CurrentUser,
    db: DbSession,
    page: int = Query(default=1, ge=1, le=10_000),
    limit: int = Query(default=20, ge=1, le=50),
):
    rows, total = scans_repo.list_scans(db, user.id, page, limit)
    return ScanListResponse(items=[_summary(scan) for scan in rows], page=page, limit=limit, total=total)


@router.get("/{scan_id}", response_model=ScanDetail)
def get_scan(scan_id: str, user: CurrentUser, db: DbSession):
    scan = _owned_scan(db, user, scan_id)
    summary = _summary(scan)
    return ScanDetail(
        **summary.model_dump(),
        signals=[
            SignalOut(
                code=s.code,
                points=s.points,
                message=s.message,
                category=s.category,
                explanation=s.explanation,
                severity=severity_for(s.points),
            )
            for s in scan.signals
        ],
        advice=advice_for(scan.verdict, limited_check=summary.limited_check),
    )


@router.delete("/{scan_id}", status_code=204)
def delete_scan(scan_id: str, user: CurrentUser, db: DbSession):
    scan = _owned_scan(db, user, scan_id)
    scans_repo.delete_scan(db, scan)
    return Response(status_code=204)


@router.post("/{scan_id}/feedback", status_code=204)
def feedback(scan_id: str, payload: FeedbackRequest, user: CurrentUser, db: DbSession):
    scan = _owned_scan(db, user, scan_id)
    scans_repo.upsert_feedback(db, scan.id, payload.label)
    return Response(status_code=204)
