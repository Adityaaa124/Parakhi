from slowapi import Limiter
from slowapi.util import get_remote_address
from starlette.requests import Request

from app.core.config import get_settings


def client_ip(request: Request) -> str:
    """Rate-limit key. Use the client IP; behind a trusted proxy use its forwarded header.

    Only the last X-Forwarded-For entry is used, because a trusted proxy appends the
    address it saw. Enable TRUST_PROXY_HEADERS only when the API sits behind that proxy.
    """
    if get_settings().trust_proxy_headers:
        forwarded = request.headers.get("x-forwarded-for", "")
        parts = [part.strip() for part in forwarded.split(",") if part.strip()]
        if parts:
            return parts[-1]
    return get_remote_address(request)


limiter = Limiter(key_func=client_ip, default_limits=[])

# Limits (per client IP). Tune in one place.
SCAN_LIMIT = "60/minute"
AUTH_LIMIT = "10/minute"
REGISTER_LIMIT = "5/minute"
