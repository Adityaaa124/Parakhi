"""Domain age (RDAP) and redirect checks. Every lookup has a timeout and an 'unknown' result."""

import asyncio
import socket
import ssl
from datetime import UTC, datetime
from urllib.parse import urlsplit

import httpx

from app.services.safe_fetch import FetchResult, UnsafeURLError, resolve_public_ip, safe_fetch
from app.services.scoring import Signal

RDAP_TIMEOUT = 4.0
TLS_TIMEOUT = 4.0
NEW_DOMAIN_DAYS = 30
YOUNG_DOMAIN_DAYS = 180


async def domain_age_days(registered_domain: str) -> int | None:
    """Return age in days from RDAP, or None when unknown."""
    url = f"https://rdap.org/domain/{registered_domain}"
    try:
        async with httpx.AsyncClient(timeout=RDAP_TIMEOUT, follow_redirects=True) as client:
            response = await client.get(url)
        if response.status_code != 200:
            return None
        data = response.json()
        for event in data.get("events", []):
            if event.get("eventAction") in ("registration", "registered"):
                date_text = event.get("eventDate", "")
                registered = datetime.fromisoformat(date_text.replace("Z", "+00:00"))
                if registered.tzinfo is None:
                    registered = registered.replace(tzinfo=UTC)
                return max(0, (datetime.now(UTC) - registered).days)
    except (httpx.HTTPError, ValueError, TypeError, KeyError):
        return None
    return None


def tls_valid(hostname: str) -> bool | None:
    """Check the certificate on port 443 for the real hostname. Returns True/False, or None.

    Uses the same public-IP guard as safe_fetch: connect to the checked IP and
    verify the certificate against the actual hostname (SNI and hostname check).
    """
    try:
        ip = resolve_public_ip(hostname)
    except UnsafeURLError:
        return None
    try:
        context = ssl.create_default_context()
        with socket.create_connection((ip, 443), timeout=TLS_TIMEOUT) as sock, context.wrap_socket(
            sock, server_hostname=hostname
        ):
            return True
    except ssl.SSLCertVerificationError:
        return False
    except (ssl.SSLError, OSError, TimeoutError):
        return None


async def network_signals(url: str, registered_domain: str) -> tuple[list[Signal], FetchResult | None]:
    """Collect signals that need the network. Missing data gives an info signal, never safety."""
    signals: list[Signal] = []
    result = await safe_fetch(url)
    if result.error:
        signals.append(Signal("FETCH_FAILED", 0, f"The link could not be checked live: {result.error}"))
    else:
        final_host = (httpx.URL(result.final_url).host or "").lower()
        original_host = (httpx.URL(url).host or "").lower()
        if final_host and final_host != original_host:
            signals.append(
                Signal("REDIRECT_OTHER_HOST", 20, f"The link redirects to another site: {final_host}.")
            )
        if result.final_url.startswith("http://"):
            signals.append(Signal("REDIRECT_TO_HTTP", 15, "The link ends on an unencrypted page."))

    age = await domain_age_days(registered_domain)
    if age is None:
        signals.append(Signal("DOMAIN_AGE_UNKNOWN", 0, "Domain age could not be checked. Unknown is not the same as safe."))
    elif age < NEW_DOMAIN_DAYS:
        signals.append(Signal("NEW_DOMAIN", 25, f"The domain is very new (about {age} days old)."))
    elif age < YOUNG_DOMAIN_DAYS:
        signals.append(Signal("YOUNG_DOMAIN", 10, f"The domain is only about {age} days old."))

    hostname = (urlsplit(url).hostname or "").lower().rstrip(".")
    cert_ok = await asyncio.to_thread(tls_valid, hostname)
    if cert_ok is False:
        signals.append(Signal("BAD_CERTIFICATE", 25, "The site's security certificate is not valid."))

    return signals, result
