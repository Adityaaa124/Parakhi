"""Train the small text classifier: TF-IDF + logistic regression.

Data: ml_training/data/messages.csv (label,text) with label "scam" or "ham".
This data is mostly synthetic Indian examples. Report results on real examples separately.
Run from backend/: python ml_training/train.py
"""

import csv
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import train_test_split

DATA_PATH = Path(__file__).parent / "data" / "messages.csv"
MODEL_PATH = Path(__file__).parents[1] / "app" / "ml" / "model.joblib"


def load_data() -> tuple[list[str], list[int]]:
    texts: list[str] = []
    labels: list[int] = []
    with DATA_PATH.open(encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle):
            texts.append(row["text"].strip())
            labels.append(1 if row["label"].strip().lower() == "scam" else 0)
    return texts, labels


def main() -> None:
    texts, labels = load_data()
    x_train, x_test, y_train, y_test = train_test_split(
        texts, labels, test_size=0.25, random_state=42, stratify=labels
    )
    vectorizer = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1)
    xtrain = vectorizer.fit_transform(x_train)
    model = LogisticRegression(max_iter=1000, class_weight="balanced")
    model.fit(xtrain, y_train)

    print("Held-out test report (synthetic data):")
    print(classification_report(y_test, model.predict(vectorizer.transform(x_test)), digits=3))
    print("Confusion matrix [ham, scam]:")
    print(confusion_matrix(y_test, model.predict(vectorizer.transform(x_test))))

    # Refit on all data for the shipped model.
    vectorizer_full = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=1)
    xall = vectorizer_full.fit_transform(texts)
    final_model = LogisticRegression(max_iter=1000, class_weight="balanced")
    final_model.fit(xall, labels)
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"vectorizer": vectorizer_full, "model": final_model}, MODEL_PATH)
    print(f"Saved model to {MODEL_PATH}")


if __name__ == "__main__":
    main()
