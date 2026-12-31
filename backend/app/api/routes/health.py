from fastapi import APIRouter
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.deps import DbSession

router = APIRouter(tags=["health"])


@router.get("/health")
def health(db: DbSession):
    try:
        db.execute(text("SELECT 1"))
        database = "ok"
    except Exception:  # noqa: BLE001
        database = "unavailable"
    status_code = 200 if database == "ok" else 503
    return JSONResponse(status_code=status_code, content={"status": "ok" if status_code == 200 else "degraded", "database": database})
