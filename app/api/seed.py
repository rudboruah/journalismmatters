"""Run: python seed.py (from app/api with venv active)."""
from app.db.seed import seed_all

if __name__ == "__main__":
    seed_all()
    print("[seed] Done.")
