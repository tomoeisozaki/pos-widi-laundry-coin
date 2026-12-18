"""Train a separate two-class model from explicitly synthetic laundry reviews."""

from pathlib import Path

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, f1_score
from sklearn.pipeline import make_pipeline

BASE_DIR = Path(__file__).resolve().parent


def main():
    data = pd.read_csv(BASE_DIR / "data/sentiment.csv")
    train, test = data[data.split == "train"], data[data.split == "test"]
    assert set(train.text.str.lower()).isdisjoint(test.text.str.lower())
    model = make_pipeline(TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5)),
                          LogisticRegression(max_iter=1000, random_state=2026, C=10))
    model.fit(train.text, train.sentiment)
    predictions = model.predict(test.text)
    score = f1_score(test.sentiment, predictions, average="macro")
    print(f"Train {len(train)}, test {len(test)}, macro-F1 {score:.4f}")
    print(classification_report(test.sentiment, predictions, zero_division=0))
    joblib.dump({"model": model, "macro_f1": score}, BASE_DIR / "sentiment_model.joblib")


if __name__ == "__main__":
    main()
