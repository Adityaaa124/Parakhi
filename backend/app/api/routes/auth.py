from fastapi import APIRouter, Request, Response

from app.api.deps import ApiError, CurrentUser, DbSession
from app.core.config import get_settings
from app.core.rate_limit import AUTH_LIMIT, REGISTER_LIMIT, limiter
from app.core.security import (
    SESSION_COOKIE_NAME,
    hash_session_token,
    new_session_token,
    session_expiry,
    verify_password,
)
from app.db.models import SessionRow
from app.repositories import users as users_repo
from app.schemas.auth import (
    DeleteAccountRequest,
    LoginRequest,
    MessageOut,
    RegisterRequest,
    UserOut,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", status_code=201, response_model=MessageOut)
@limiter.limit(REGISTER_LIMIT)
def register(payload: RegisterRequest, request: Request, db: DbSession):
    # Generic acknowledgement: it does not reveal if the email already exists.
    if users_repo.get_by_email(db, payload.email) is None:
        users_repo.create_user(db, payload.email, payload.password)
    return MessageOut(message="Request received. If the address is valid, you can now sign in.")


@router.post("/login", response_model=UserOut)
@limiter.limit(AUTH_LIMIT)
def login(payload: LoginRequest, request: Request, response: Response, db: DbSession):
    user = users_repo.get_by_email(db, payload.email)
    if user is None or not verify_password(payload.password, user.password_hash):
        raise ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.")
    settings = get_settings()
    token = new_session_token()
    db.add(
        SessionRow(
            token_hash=hash_session_token(token),
            user_id=user.id,
            expires_at=session_expiry(settings.session_days),
        )
    )
    db.commit()
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=settings.session_days * 24 * 3600,
        path="/",
    )
    return UserOut(id=str(user.id), email=user.email)


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, db: DbSession):
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if token:
        session_row = db.get(SessionRow, hash_session_token(token))
        if session_row is not None:
            db.delete(session_row)
            db.commit()
    response.delete_cookie(SESSION_COOKIE_NAME, path="/")
    return Response(status_code=204)


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return UserOut(id=str(user.id), email=user.email)


@router.delete("/me", status_code=204)
def delete_account(payload: DeleteAccountRequest, user: CurrentUser, db: DbSession):
    if not verify_password(payload.password, user.password_hash):
        raise ApiError(401, "INVALID_CREDENTIALS", "Password is incorrect.")
    users_repo.delete_user(db, user)
    return Response(status_code=204)
