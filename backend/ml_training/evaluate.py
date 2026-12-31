"""Evaluate the classifier on a held-out split. Prints precision, recall, FPR and confusion matrix.

A fresh model is trained on the training split only, so the test split stays unseen.
Run from backend/: python ml_training/evaluate.py
"""

import csv
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix
from sklearn.model_selection import train_test_split

DATA_PATH = Path(__file__).parent / "data" / "messages.csv"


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
    model = LogisticRegression(max_iter=1000, class_weight="balanced")
    model.fit(vectorizer.fit_transform(x_train), y_train)
    probabilities = model.predict_proba(vectorizer.transform(x_test))[:, 1]
    predictions = [1 if p >= 0.5 else 0 for p in probabilities]
    tn, fp, fn, tp = confusion_matrix(y_test, predictions, labels=[0, 1]).ravel()
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    fpr = fp / (fp + tn) if fp + tn else 0.0
    print(f"Held-out samples: {len(x_test)}  TP={tp} TN={tn} FP={fp} FN={fn}")
    print(f"Precision: {precision:.3f}")
    print(f"Recall:    {recall:.3f}")
    print(f"FPR:       {fpr:.3f}")


if __name__ == "__main__":
    main()
