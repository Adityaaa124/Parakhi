import uuid
from datetime import UTC, datetime

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.db.models import Feedback, Scan, ScanSignal, SessionRow


def create_scan(
    db: Session,
    user_id: uuid.UUID,
    kind: str,
    subject: str,
    score: int,
    verdict: str,
    signals: list[dict],
) -> Scan:
    """Insert one scan and all its signals in one transaction. Subject must be redacted."""
    scan = Scan(
        user_id=user_id,
        kind=kind,
        subject=subject[:255],
        score=score,
        verdict=verdict,
        created_at=datetime.now(UTC),
    )
    db.add(scan)
    db.flush()
    for signal in signals:
        db.add(
            ScanSignal(
                scan_id=scan.id,
                code=signal["code"][:50],
                points=signal["points"],
                message=signal["message"],
                category=signal.get("category", "General")[:40],
                explanation=signal.get("explanation", ""),
            )
        )
    db.commit()
    db.refresh(scan)
    return scan


def list_scans(db: Session, user_id: uuid.UUID, page: int, limit: int) -> tuple[list[Scan], int]:
    total = db.scalar(select(func.count()).select_from(Scan).where(Scan.user_id == user_id)) or 0
    rows = db.scalars(
        select(Scan)
        .where(Scan.user_id == user_id)
        .order_by(Scan.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()
    return list(rows), int(total)


def get_scan(db: Session, user_id: uuid.UUID, scan_id: uuid.UUID) -> Scan | None:
    return db.scalar(select(Scan).where(Scan.id == scan_id, Scan.user_id == user_id))


def delete_scan(db: Session, scan: Scan) -> None:
    db.delete(scan)
    db.commit()


def upsert_feedback(db: Session, scan_id: uuid.UUID, label: str) -> None:
    existing = db.get(Feedback, scan_id)
    if existing is None:
        db.add(Feedback(scan_id=scan_id, label=label))
    else:
        existing.label = label
        existing.created_at = datetime.now(UTC)
    db.commit()


def purge_old_data(db: Session, scan_days: int = 90) -> tuple[int, int]:
    """Delete scans older than scan_days and expired sessions. Returns (scans, sessions)."""
    from datetime import timedelta

    cutoff = datetime.now(UTC) - timedelta(days=scan_days)
    now = datetime.now(UTC)
    scans_deleted = db.execute(delete(Scan).where(Scan.created_at < cutoff)).rowcount or 0
    sessions_deleted = db.execute(delete(SessionRow).where(SessionRow.expires_at < now)).rowcount or 0
    db.commit()
    return scans_deleted, sessions_deleted
