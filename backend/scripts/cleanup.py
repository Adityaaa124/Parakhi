"""Delete history older than 90 days and expired sessions. Run on a schedule or by hand.

Run from backend/: python -m scripts.cleanup
"""

from app.db.session import SessionLocal
from app.repositories.scans import purge_old_data


def main() -> None:
    with SessionLocal() as db:
        scans_deleted, sessions_deleted = purge_old_data(db)
    print(f"Deleted {scans_deleted} old scans and {sessions_deleted} expired sessions.")


if __name__ == "__main__":
    main()
