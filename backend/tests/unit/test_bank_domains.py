import pytest
from sqlalchemy import select

from app.db.models import Brand, BrandDomain
from app.repositories.brands import load_brand_context, seed_brands
from app.services.brands import BRANDS
from app.services.url_checks import check_url

# Official .bank.in domains listed on RBI's "Websites of Banks in India" page
# and confirmed on the banks' own websites or notices.
OFFICIAL_BANK_IN_DOMAINS = [
    ("State Bank of India", "sbi.bank.in"),
    ("HDFC Bank", "hdfc.bank.in"),
    ("ICICI Bank", "icici.bank.in"),
    ("Axis Bank", "axis.bank.in"),
    ("Kotak Mahindra Bank", "kotak.bank.in"),
    ("Punjab National Bank", "pnb.bank.in"),
    ("Bank of Baroda", "bankofbaroda.bank.in"),
    ("Canara Bank", "canarabank.bank.in"),
    ("Union Bank of India", "unionbankofindia.bank.in"),
    ("Union Bank of India", "unionbankonline.bank.in"),
    ("Bank of India", "bankofindia.bank.in"),
    ("Bank of Maharashtra", "bankofmaharashtra.bank.in"),
    ("Central Bank of India", "centralbank.bank.in"),
    ("Indian Bank", "indianbank.bank.in"),
    ("Indian Overseas Bank", "iob.bank.in"),
    ("Punjab & Sind Bank", "punjabandsind.bank.in"),
    ("UCO Bank", "uco.bank.in"),
    ("Yes Bank", "yes.bank.in"),
    ("IndusInd Bank", "indusind.bank.in"),
    ("IDBI Bank", "idbi.bank.in"),
    ("Federal Bank", "federal.bank.in"),
    ("IDFC FIRST Bank", "idfcfirst.bank.in"),
    ("Bandhan Bank", "bandhan.bank.in"),
    ("RBL Bank", "rbl.bank.in"),
    ("Jammu & Kashmir Bank", "jkb.bank.in"),
    ("South Indian Bank", "southindianbank.bank.in"),
    ("Karur Vysya Bank", "kvb.bank.in"),
    ("City Union Bank", "cityunionbank.bank.in"),
    ("Karnataka Bank", "karnatakabank.bank.in"),
    ("CSB Bank", "csb.bank.in"),
    ("DCB Bank", "dcb.bank.in"),
    ("Dhanlaxmi Bank", "dhan.bank.in"),
    ("Nainital Bank", "nainitalbank.bank.in"),
    ("Tamilnad Mercantile Bank", "tmb.bank.in"),
    ("Airtel Payments Bank", "airtelpayments.bank.in"),
    ("India Post Payments Bank", "ippbonline.bank.in"),
    ("Fino Payments Bank", "fino.bank.in"),
    ("Jio Payments Bank", "jiopayments.bank.in"),
    ("NSDL Payments Bank", "nsdlpayments.bank.in"),
    ("Paytm Payments Bank", "paytm.bank.in"),
]


@pytest.mark.parametrize("brand_name,domain", OFFICIAL_BANK_IN_DOMAINS)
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


def test_seeded_database_context_verifies_all_official_bank_in_domains(db):
    ctx = load_brand_context(db)
    for _brand_name, domain in OFFICIAL_BANK_IN_DOMAINS:
        signals, _url, _reg = check_url(f"https://{domain}/", ctx)
        codes = {signal.code for signal in signals}
        assert "VERIFIED_DOMAIN" in codes, domain
        assert "BRAND_LOOKALIKE" not in codes, domain
