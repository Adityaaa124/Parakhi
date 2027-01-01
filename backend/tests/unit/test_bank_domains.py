import pytest
from sqlalchemy import select

from app.db.models import Brand, BrandDomain
from app.repositories.brands import seed_brands
from app.services.brands import BRANDS


@pytest.mark.parametrize(
    "brand_name,domain",
    [
        ("HDFC Bank", "hdfc.bank.in"),
        ("ICICI Bank", "icici.bank.in"),
        ("State Bank of India", "sbi.bank.in"),
    ],
)
def test_seed_brands_adds_new_domain_to_existing_brand(db, brand_name, domain):
    brand = db.scalar(select(Brand).where(Brand.name == brand_name))
    assert brand is not None

    existing = db.scalar(
        select(BrandDomain).where(BrandDomain.brand_id == brand.id, BrandDomain.domain == domain)
    )
    if existing is not None:
        db.delete(existing)
        db.commit()
    assert db.scalar(
        select(BrandDomain).where(BrandDomain.brand_id == brand.id, BrandDomain.domain == domain)
    ) is None

    count = seed_brands(db)

    assert count == len(BRANDS)
    assert db.scalar(
        select(BrandDomain).where(BrandDomain.brand_id == brand.id, BrandDomain.domain == domain)
    ) is not None
