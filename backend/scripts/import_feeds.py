"""Import threat feeds into the local blocklist table.

Sources:
- URLhaus (needs a free Auth-Key, set URLHAUS_AUTH_KEY)
- OpenPhish (public text feed, no key)

Only hashes are stored. Every feed is optional: if a feed fails or is missing, the
others still import and the app keeps working.

Run from backend/: python -m scripts.import_feeds
"""

import os

import httpx

from app.core.config import get_settings
from app.db.session import SessionLocal
from app.repositories.brands import add_blocklist_hash

URLHAUS_CSV = "https://urlhaus.abuse.ch/downloads/csv_recent/"
OPENPHISH_FEED = "https://openphish.com/feed.txt"
TIMEOUT = 15.0
MAX_ENTRIES = 2000


def _urlhaus_urls() -> list[str]:
    key = get_settings().urlhaus_auth_key or os.environ.get("URLHAUS_AUTH_KEY", "")
    if not key:
        return []
    response = httpx.get(URLHAUS_CSV, headers={"Auth-Key": key}, timeout=TIMEOUT)
    response.raise_for_status()
    urls: list[str] = []
    for line in response.text.splitlines():
        if line.startswith("#") or not line.strip():
            continue
        parts = line.split('","')
        if len(parts) > 2:
            url = parts[2].strip('" ')
            if url.startswith("http"):
                urls.append(url)
        if len(urls) >= MAX_ENTRIES:
            break
    return urls


def _openphish_urls() -> list[str]:
    response = httpx.get(OPENPHISH_FEED, timeout=TIMEOUT)
    response.raise_for_status()
    return [line.strip() for line in response.text.splitlines() if line.startswith("http")][:MAX_ENTRIES]


def main() -> None:
    settings = get_settings()
    with SessionLocal() as db:
        for source, loader in (("urlhaus", _urlhaus_urls), ("openphish", _openphish_urls)):
            try:
                urls = loader()
            except Exception as exc:  # noqa: BLE001
                print(f"{source}: skipped ({type(exc).__name__})")
                continue
            for url in urls:
                add_blocklist_hash(db, url, source)
            db.commit()
            print(f"{source}: imported {len(urls)} entries (network checks enabled: {settings.enable_network_checks})")


if __name__ == "__main__":
    main()
