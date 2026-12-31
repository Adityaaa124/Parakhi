"""Evaluate the classifier on a held-out split, per data source.

Synthetic Indian/Hinglish rows and real UCI SMS rows are reported separately.
A fresh model is trained on the training split only, so the test split stays unseen.
Run from backend/: python ml_training/evaluate.py
"""

from dataset import load_examples, metrics, split_by_source
from train import fit_pipeline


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
        print(f"\nSource: {source}  samples: {len(subset)}")
        print(f"  Precision: {result['precision']:.3f}")
        print(f"  Recall:    {result['recall']:.3f}")
        print(f"  FPR:       {result['fpr']:.3f}")
        print(f"  Confusion matrix [ham, scam]: TN={result['tn']} FP={result['fp']} FN={result['fn']} TP={result['tp']}")


if __name__ == "__main__":
    main()
