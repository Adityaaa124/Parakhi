import hashlib
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import BlocklistEntry, Brand, BrandDomain
from app.services.brands import BRANDS, BrandContext, build_context


def load_brand_context(db: Session) -> BrandContext:
    rows = db.execute(
        select(Brand.name, BrandDomain.domain).join(BrandDomain, BrandDomain.brand_id == Brand.id)
    ).all()
    pairs: dict[str, list[str]] = {}
    for name, domain in rows:
        pairs.setdefault(name, []).append(domain)
    if not pairs:
        # Seed data is missing (for example a fresh test database): use the built-in list.
        return build_context([(name, domains) for name, domains, _ in BRANDS])
    return build_context(list(pairs.items()))


def seed_brands(db: Session) -> int:
    """Idempotently insert the brand list. Returns the number of brands present."""
    for name, domains, _handles in BRANDS:
        brand = db.scalar(select(Brand).where(Brand.name == name))
        if brand is None:
            brand = Brand(name=name)
            db.add(brand)
            db.flush()
        existing = set(db.scalars(select(BrandDomain.domain).where(BrandDomain.brand_id == brand.id)))
        for domain in domains:
            if domain not in existing:
                db.add(BrandDomain(domain=domain, brand_id=brand.id, verified_on=datetime.now(UTC).date()))
    db.commit()
    return len(BRANDS)


def is_blocklisted(db: Session, urls: list[str]) -> bool:
    hashes = [hashlib.sha256(url.encode("utf-8")).hexdigest() for url in urls if url]
    if not hashes:
        return False
    row = db.scalar(select(BlocklistEntry.url_hash).where(BlocklistEntry.url_hash.in_(hashes)).limit(1))
    return row is not None


def add_blocklist_hash(db: Session, url: str, source: str) -> None:
    url_hash = hashlib.sha256(url.encode("utf-8")).hexdigest()
    if db.get(BlocklistEntry, url_hash) is None:
        db.add(BlocklistEntry(url_hash=url_hash, source=source))
