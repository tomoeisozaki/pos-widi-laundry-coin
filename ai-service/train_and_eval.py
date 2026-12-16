"""Latih dan bandingkan 2 model klasifikasi intent (TF-IDF) memakai macro-F1.

Sumber utama: data/intents.json (contoh_pelanggan & contoh_petugas tiap intent).
Sampel out_of_domain + variasi tambahan diambil dari dataset_intent.json.
Jalankan sekali sebelum menyalakan server: python train_and_eval.py
Model terbaik disimpan ke intent_model.joblib.
"""

import json
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, f1_score
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import ComplementNB
from sklearn.pipeline import Pipeline

BASE_DIR = Path(__file__).resolve().parent

with open(BASE_DIR / "data" / "intents.json", "r", encoding="utf-8") as f:
    INTENTS = json.load(f)["intents"]

with open(BASE_DIR / "dataset_intent.json", "r", encoding="utf-8") as f:
    LEGACY = json.load(f)["samples"]

# Nama intent lama -> nama intent resmi di data/intents.json (untuk memperkaya variasi kalimat).
LEGACY_INTENT_MAP = {
    "tarif": "harga_layanan",
    "jam_buka": "jam_operasional",
    "kapasitas_mesin": "kapasitas_mesin",
    "estimasi_waktu": "estimasi_selesai",
    "lokasi": "lokasi_toko",
    "metode_bayar": "metode_pembayaran",
}

texts = []
labels = []
for intent, item in INTENTS.items():
    for field in ("contoh_pelanggan", "contoh_petugas"):
        text = (item.get(field) or "").strip()
        if text:
            texts.append(text)
            labels.append(intent)

for sample in LEGACY:
    if sample["intent"] == "out_of_domain":
        texts.append(sample["text"])
        labels.append("out_of_domain")
    elif sample["intent"] in LEGACY_INTENT_MAP:
        texts.append(sample["text"])
        labels.append(LEGACY_INTENT_MAP[sample["intent"]])

X_train, X_test, y_train, y_test = train_test_split(
    texts, labels, test_size=0.3, random_state=42, stratify=labels
)

models = {
    "LogisticRegression": Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2))),
        # C lebih longgar agar probabilitas in-domain terpisah jelas dari out_of_domain
        ("clf", LogisticRegression(max_iter=1000, random_state=42, C=10)),
    ]),
    "ComplementNB": Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2))),
        ("clf", ComplementNB()),
    ]),
}

best_name = None
best_score = -1.0
best_model = None

for name, pipeline in models.items():
    pipeline.fit(X_train, y_train)
    preds = pipeline.predict(X_test)
    macro_f1 = f1_score(y_test, preds, average="macro")
    print(f"=== Model: {name} | Macro-F1: {macro_f1:.4f} ===")
    print(classification_report(y_test, preds, zero_division=0))

    if macro_f1 > best_score:
        best_score = macro_f1
        best_name = name
        best_model = pipeline

# Latih ulang model terbaik pada seluruh dataset sebelum disimpan
best_model.fit(texts, labels)
joblib.dump(
    {"model": best_model, "model_name": best_name, "macro_f1": best_score},
    BASE_DIR / "intent_model.joblib",
)
print(f"Model terpilih disimpan: {best_name} (Macro-F1 uji = {best_score:.4f})")
