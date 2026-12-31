"""Train the small text classifier: TF-IDF + logistic regression.

Data sources (reported separately):
- synthetic: curated Indian English and Hinglish examples in data/messages.csv
- real: UCI SMS Spam Collection (English SMS, UK) in data/uci_sms_spam.csv

Run from backend/: python ml_training/train.py
"""

from pathlib import Path

import joblib
from dataset import Example, load_examples, metrics, split_by_source
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression

MODEL_PATH = Path(__file__).parents[1] / "app" / "ml" / "model.joblib"


def make_model():
    vectorizer = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1)
    # Light regularisation without class re-weighting keeps genuine bank alerts
    # from looking like spam. New scikit-learn uses alpha; older versions use C.
    try:
        model = LogisticRegression(max_iter=1000, alpha=0.33)
    except TypeError:  # pragma: no cover - depends on scikit-learn version
        model = LogisticRegression(max_iter=1000, C=3.0)
    return vectorizer, model


def fit_pipeline(train: list[Example]):
    vectorizer, model = make_model()
    texts = [example.text for example in train]
    labels = [example.label for example in train]
    model.fit(vectorizer.fit_transform(texts), labels)
    return vectorizer, model


def main() -> None:
    examples = load_examples()
    train, test = split_by_source(examples)
    vectorizer, model = fit_pipeline(train)

    print(f"Train rows: {len(train)}  Held-out rows: {len(test)}")
    for source in sorted({example.source for example in examples}):
        subset = [example for example in test if example.source == source]
        if not subset:
            continue
        predictions = model.predict(vectorizer.transform([example.text for example in subset])).tolist()
        result = metrics([example.label for example in subset], predictions)
        print(
            f"{source}: n={len(subset)} precision={result['precision']:.3f} recall={result['recall']:.3f} "
            f"fpr={result['fpr']:.3f} TP={result['tp']} TN={result['tn']} FP={result['fp']} FN={result['fn']}"
        )

    # Refit on all data for the shipped model.
    vectorizer_full, final_model = fit_pipeline(examples)
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"vectorizer": vectorizer_full, "model": final_model}, MODEL_PATH)
    print(f"Saved model to {MODEL_PATH}")


if __name__ == "__main__":
    main()
