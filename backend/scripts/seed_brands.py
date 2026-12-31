"""Seed the brands and brand_domains tables. Run from backend/: python -m scripts.seed_brands"""

from app.db.session import SessionLocal
from app.repositories.brands import seed_brands


def main() -> None:
    with SessionLocal() as db:
        count = seed_brands(db)
    print(f"Seed complete. Brands in the list: {count}")


if __name__ == "__main__":
    main()
