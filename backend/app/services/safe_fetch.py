"""Guarded network access. The only code allowed to contact user-supplied addresses.

Rules:
- http/https only, ports 80/443 only
- resolve the host and reject any non-public address
- follow a small number of redirects, checking every hop again
- time and size limits
"""

import ipaddress
import socket
from dataclasses import dataclass
from urllib.parse import urljoin, urlsplit

import httpx

MAX_REDIRECTS = 3
TIMEOUT_SECONDS = 5.0
MAX_BYTES = 100_000
ALLOWED_PORTS = (None, 80, 443)


class UnsafeURLError(Exception):
    """The URL points to a blocked or non-public address."""


@dataclass
class FetchResult:
    status: int | None
    final_url: str
    redirects: int
    error: str | None = None
    content_type: str | None = None


def _is_public(ip_text: str) -> bool:
    try:
        ip = ipaddress.ip_address(ip_text)
    except ValueError:
        return False
    if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_reserved or ip.is_unspecified:
        return False
    return ip.is_global


def resolve_public_ip(hostname: str) -> str:
    """Resolve the host and return one public IP, or raise UnsafeURLError."""
    try:
        infos = socket.getaddrinfo(hostname, None, proto=socket.IPPROTO_TCP)
    except socket.gaierror as exc:
        raise UnsafeURLError("The website address could not be resolved.") from exc
    if not infos:
        raise UnsafeURLError("The website address could not be resolved.")
    chosen = None
    for info in infos:
        ip_text = info[4][0]
        if not _is_public(ip_text):
            # Refuse the whole host if any address is non-public.
            raise UnsafeURLError("The link points to a private or internal address.")
        chosen = chosen or ip_text
    if chosen is None:
        raise UnsafeURLError("The website address could not be resolved.")
    return chosen


def check_url_safety(url: str) -> tuple[str, str]:
    """Return (url, hostname) if the URL is allowed, else raise UnsafeURLError."""
    parts = urlsplit(url)
    if parts.scheme.lower() not in ("http", "https"):
        raise UnsafeURLError("Only http and https links can be checked.")
    hostname = (parts.hostname or "").lower().rstrip(".")
    if not hostname:
        raise UnsafeURLError("The link has no website address.")
    if parts.port not in ALLOWED_PORTS:
        raise UnsafeURLError("Only standard web ports are allowed.")
    if hostname in ("localhost",) or hostname.endswith(".local") or hostname.endswith(".internal"):
        raise UnsafeURLError("Local addresses are not allowed.")
    return url, hostname


async def safe_fetch(url: str) -> FetchResult:
    """Visit a URL with all guards. Never raises for network errors: returns error text instead."""
    current = url
    redirects = 0
    try:
        async with httpx.AsyncClient(follow_redirects=False, timeout=TIMEOUT_SECONDS) as client:
            while True:
                current, hostname = check_url_safety(current)
                resolve_public_ip(hostname)
                async with client.stream("GET", current) as response:
                    if response.status_code in (301, 302, 303, 307, 308):
                        location = response.headers.get("location")
                        if not location:
                            return FetchResult(response.status_code, current, redirects)
                        redirects += 1
                        if redirects > MAX_REDIRECTS:
                            return FetchResult(response.status_code, current, redirects, error="Too many redirects.")
                        current = urljoin(current, location)
                        continue
                    received = 0
                    async for chunk in response.aiter_bytes():
                        received += len(chunk)
                        if received >= MAX_BYTES:
                            break
                    return FetchResult(
                        status=response.status_code,
                        final_url=str(response.url),
                        redirects=redirects,
                        content_type=response.headers.get("content-type"),
                    )
    except UnsafeURLError as exc:
        return FetchResult(None, current, redirects, error=str(exc))
    except httpx.TimeoutException:
        return FetchResult(None, current, redirects, error="The site did not answer in time.")
    except httpx.HTTPError:
        return FetchResult(None, current, redirects, error="The site could not be reached.")
