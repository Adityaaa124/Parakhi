import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.routing import APIRouter
from slowapi.errors import RateLimitExceeded
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.deps import ApiError
from app.api.routes import auth, health, history, scan
from app.core.config import get_settings
from app.core.logging import RequestLogMiddleware, configure_logging
from app.core.rate_limit import limiter

MAX_BODY_BYTES = 64 * 1024
STATE_CHANGING = {"POST", "PUT", "PATCH", "DELETE"}

logger = logging.getLogger("scamshield")


def error_response(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status_code, content={"error": {"code": code, "message": message}})


@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    is_prod = settings.is_production
    app = FastAPI(
        title="ScamShield India API",
        version="0.1.0",
        docs_url=None if is_prod else "/docs",
        redoc_url=None if is_prod else "/redoc",
        openapi_url=None if is_prod else "/openapi.json",
        lifespan=lifespan,
    )

    app.state.limiter = limiter
    app.add_middleware(RequestLogMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    @app.middleware("http")
    async def security_middleware(request: Request, call_next):
        # Origin check on state-changing requests that carry an Origin header.
        if request.method in STATE_CHANGING:
            origin = request.headers.get("origin")
            if origin is not None:
                allowed = set(settings.origins)
                same_host = origin.split("://")[-1].rstrip("/") == request.headers.get("host", "")
                if origin not in allowed and not same_host:
                    return error_response(403, "FORBIDDEN_ORIGIN", "This origin is not allowed.")
        content_length = request.headers.get("content-length")
        if content_length and content_length.isdigit() and int(content_length) > MAX_BODY_BYTES:
            return error_response(413, "PAYLOAD_TOO_LARGE", "The request body is too large.")
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
        if is_prod:
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return response

    @app.exception_handler(ApiError)
    async def handle_api_error(request: Request, exc: ApiError):
        return error_response(exc.status_code, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def handle_validation(request: Request, exc: RequestValidationError):
        first = exc.errors()[0] if exc.errors() else {}
        location = first.get("loc", [])
        field = location[-1] if location else "input"
        message = first.get("msg", "Invalid input")
        if field == "url":
            message = "url is required" if "missing" in message else f"url is invalid: {message}"
        return error_response(422, "VALIDATION_ERROR", f"{field}: {message}")

    @app.exception_handler(StarletteHTTPException)
    async def handle_http(request: Request, exc: StarletteHTTPException):
        code = "NOT_FOUND" if exc.status_code == 404 else "HTTP_ERROR"
        return error_response(exc.status_code, code, str(exc.detail))

    @app.exception_handler(RateLimitExceeded)
    async def handle_rate_limit(request: Request, exc: RateLimitExceeded):
        return error_response(429, "RATE_LIMITED", "Too many requests. Please wait and try again.")

    @app.exception_handler(Exception)
    async def handle_unexpected(request: Request, exc: Exception):
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return error_response(500, "INTERNAL_ERROR", "Something went wrong. Please try again.")

    api = APIRouter(prefix="/api/v1")
    api.include_router(health.router)
    api.include_router(scan.router)
    api.include_router(auth.router)
    api.include_router(history.router)
    app.include_router(api)
    return app


app = create_app()
