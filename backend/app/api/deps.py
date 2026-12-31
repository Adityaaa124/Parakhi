from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.core.security import SESSION_COOKIE_NAME, hash_session_token
from app.db.models import SessionRow, User
from app.db.session import get_db


class ApiError(Exception):
    def __init__(self, status_code: int, code: str, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


def _user_from_request(request: Request, db: Session) -> User | None:
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if not token:
        return None
    token_hash = hash_session_token(token)
    session_row = db.get(SessionRow, token_hash)
    if session_row is None:
        return None
    expires_at = session_row.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=UTC)
    if expires_at <= datetime.now(UTC):
        db.delete(session_row)
        db.commit()
        return None
    return db.get(User, session_row.user_id)


def get_current_user(request: Request, db: Annotated[Session, Depends(get_db)]) -> User:
    user = _user_from_request(request, db)
    if user is None:
        raise ApiError(401, "UNAUTHENTICATED", "Please sign in to continue.")
    return user


def get_optional_user(request: Request, db: Annotated[Session, Depends(get_db)]) -> User | None:
    return _user_from_request(request, db)


CurrentUser = Annotated[User, Depends(get_current_user)]
OptionalUser = Annotated[User | None, Depends(get_optional_user)]
DbSession = Annotated[Session, Depends(get_db)]
