"""Load the local text classifier and return a scam probability.

If the model file is missing or cannot be loaded, the app still works: the classifier is
one signal among many, and rules stay in charge.
"""

from functools import lru_cache
from pathlib import Path

MODEL_PATH = Path(__file__).with_name("model.joblib")


@lru_cache(maxsize=1)
def load_model() -> dict | None:
    if not MODEL_PATH.exists():
        return None
    try:
        import joblib

        bundle = joblib.load(MODEL_PATH)
    except Exception:  # noqa: BLE001 - a broken model must never break scanning
        return None
    if not isinstance(bundle, dict) or "vectorizer" not in bundle or "model" not in bundle:
        return None
    return bundle


def predict_scam_probability(text: str) -> float | None:
    bundle = load_model()
    if bundle is None:
        return None
    try:
        features = bundle["vectorizer"].transform([text])
        probability = float(bundle["model"].predict_proba(features)[0][1])
    except Exception:  # noqa: BLE001
        return None
    return max(0.0, min(1.0, probability))
