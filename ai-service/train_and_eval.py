"""Bandingkan dua model TF-IDF dan buat artefak untuk layanan AI."""

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, f1_score
from sklearn.model_selection import StratifiedGroupKFold, cross_val_score
from sklearn.naive_bayes import ComplementNB
from sklearn.pipeline import Pipeline

from scripts.split_dataset import N_FOLD, SEED, kelompok_parafrase
from scripts.validasi_dataset import LABELS, ROOT, normalisasi, pasangan_manual


def main():
    train = pd.read_csv(ROOT / "data/train.csv")
    texts = train["teks"].tolist()
    train_keys = {normalisasi(text) for text in texts}
    train_pairs = [
        (a, b) for a, b in pasangan_manual()
        if normalisasi(a) in train_keys and normalisasi(b) in train_keys
    ]
    groups = kelompok_parafrase(texts, train_pairs)
    cv = StratifiedGroupKFold(n_splits=N_FOLD, shuffle=True, random_state=SEED)
    folds = list(cv.split(texts, train["intent"] + "|" + train["suara"], groups))
    models = {
        "LogisticRegression": Pipeline([
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2))),
            ("clf", LogisticRegression(max_iter=1000, random_state=SEED, C=10)),
        ]),
        "ComplementNB": Pipeline([
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2))),
            ("clf", ComplementNB()),
        ]),
    }
    scores = {
        name: cross_val_score(model, texts, train["intent"], cv=folds, scoring="f1_macro").mean()
        for name, model in models.items()
    }
    best = max(scores, key=scores.__getitem__)

    test = pd.read_csv(ROOT / "data/test.csv")
    for name, model in models.items():
        model.fit(texts, train["intent"])
        predictions = model.predict(test["teks"])
        macro_f1 = f1_score(test["intent"], predictions, labels=LABELS, average="macro")
        print(f"=== {name} | Macro-F1 CV: {scores[name]:.4f} | Macro-F1 test: {macro_f1:.4f} ===")
        print(classification_report(test["intent"], predictions, labels=LABELS, zero_division=0))
        if name == best:
            joblib.dump(
                {"model": model, "model_name": name, "macro_f1": macro_f1},
                ROOT / "intent_model.joblib",
            )
    print(f"Model terpilih berdasarkan CV train: {best}")


if __name__ == "__main__":
    main()
