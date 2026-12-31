"""Shared data loading and group-aware splitting for the text classifier.

Two labelled sources are kept apart in reporting:
- synthetic: curated Indian English and Hinglish examples (ml_training/data/messages.csv)
- real: UCI SMS Spam Collection, English SMS from the UK (ml_training/data/uci_sms_spam.csv)

Near-duplicate texts stay on one side of the split by grouping on a normalised key.
"""

import csv
import re
from dataclasses import dataclass
from pathlib import Path

from sklearn.model_selection import train_test_split

DATA_DIR = Path(__file__).parent / "data"

SOURCES: dict[str, Path] = {
    "synthetic": DATA_DIR / "messages.csv",
    "real": DATA_DIR / "uci_sms_spam.csv",
}

_NORMALISE_RE = re.compile(r"[^a-z0-9]+")


@dataclass(frozen=True)
class Example:
    source: str
    text: str
    label: int  # 1 = scam/spam, 0 = genuine/ham


def group_key(text: str) -> str:
    """Normalised key so small punctuation or spacing changes stay in one group."""
    return _NORMALISE_RE.sub(" ", text.lower()).strip()


def load_examples() -> list[Example]:
    examples: list[Example] = []
    for source, path in SOURCES.items():
        if not path.exists():
            continue
        with path.open(encoding="utf-8", newline="") as handle:
            for row in csv.DictReader(handle):
                text = (row.get("text") or "").strip()
                if not text:
                    continue
                label = 1 if (row.get("label") or "").strip().lower() in ("scam", "spam") else 0
                examples.append(Example(source=source, text=text, label=label))
    return examples


def split_by_source(examples: list[Example], test_size: float = 0.25, seed: int = 42):
    """Return (train, test) with groups kept together and each source/label split evenly."""
    groups: dict[tuple[str, int, str], list[Example]] = {}
    for example in examples:
        groups.setdefault((example.source, example.label, group_key(example.text)), []).append(example)

    train: list[Example] = []
    test: list[Example] = []
    for source in SOURCES:
        for label in (0, 1):
            keys = sorted(key for key in groups if key[0] == source and key[1] == label)
            if not keys:
                continue
            if len(keys) == 1:
                train_keys, test_keys = keys, []
            else:
                train_keys, test_keys = train_test_split(keys, test_size=test_size, random_state=seed)
            for key in train_keys:
                train.extend(groups[key])
            for key in test_keys:
                test.extend(groups[key])
    return train, test


def metrics(y_true: list[int], y_pred: list[int]) -> dict[str, float | int]:
    tp = sum(1 for t, p in zip(y_true, y_pred, strict=True) if t == 1 and p == 1)
    tn = sum(1 for t, p in zip(y_true, y_pred, strict=True) if t == 0 and p == 0)
    fp = sum(1 for t, p in zip(y_true, y_pred, strict=True) if t == 0 and p == 1)
    fn = sum(1 for t, p in zip(y_true, y_pred, strict=True) if t == 1 and p == 0)
    return {
        "tp": tp,
        "tn": tn,
        "fp": fp,
        "fn": fn,
        "precision": tp / (tp + fp) if tp + fp else 0.0,
        "recall": tp / (tp + fn) if tp + fn else 0.0,
        "fpr": fp / (fp + tn) if fp + tn else 0.0,
    }
