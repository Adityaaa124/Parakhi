from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address, default_limits=[])

# Limits (per client IP). Tune in one place.
SCAN_LIMIT = "60/minute"
AUTH_LIMIT = "10/minute"
REGISTER_LIMIT = "5/minute"
