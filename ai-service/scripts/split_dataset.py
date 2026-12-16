"""Split dataset intent (#15): stratified per intent (dan suara) ~80/20, seed 2026, parafrase dekat tidak menyeberang.

Parafrase dekat (TF-IDF char n-gram, cosine >= AMBANG_PARAFRASE di validasi_dataset.py, ditambah pasangan
hasil review manual di data/parafrase_manual.csv) digabung jadi satu kelompok, lalu
StratifiedGroupKFold memasukkan tiap kelompok utuh ke train atau test.
luar_topik_uji.csv sengaja tidak dibaca: file itu khusus uji domain gate (#23).
"""
import sys

import numpy as np
import pandas as pd
from scipy.sparse.csgraph import connected_components
from sklearn.model_selection import StratifiedGroupKFold

if __package__:
    from .validasi_dataset import AMBANG_PARAFRASE, LABELS, ROOT, mirip_tfidf, normalisasi, pasangan_manual
else:
    from validasi_dataset import AMBANG_PARAFRASE, LABELS, ROOT, mirip_tfidf, normalisasi, pasangan_manual

SEED = 2026  # sama dengan SEED tim DS (data-science/config.py)
N_FOLD = 5   # 1 dari 5 fold = 20% uji


def kelompok_parafrase(teks, pasangan):
    """Nomor kelompok per baris: baris yang saling mirip (langsung atau berantai) satu kelompok.
    Mirip = cosine >= AMBANG_PARAFRASE, atau ditandai sama di data/parafrase_manual.csv."""
    graf = mirip_tfidf(teks, teks) >= AMBANG_PARAFRASE
    posisi = {normalisasi(t): i for i, t in enumerate(teks)}
    for a, b in pasangan:
        graf[posisi[normalisasi(a)], posisi[normalisasi(b)]] = True  # validator menjamin keduanya ada
    return connected_components(graf, directed=False)[1]


def split(df):
    grup = kelompok_parafrase(df["teks"].tolist(), pasangan_manual())
    sgkf = StratifiedGroupKFold(n_splits=N_FOLD, shuffle=True, random_state=SEED)
    # Strata intent+suara: tiap intent tetap ~80/20 dan proporsi pelanggan:petugas ikut terjaga di test.
    strata = df["intent"] + "|" + df["suara"]
    idx_train, idx_test = next(sgkf.split(df, strata, groups=grup))
    train, test = df.iloc[idx_train], df.iloc[idx_test]

    # Pengaman (bukan assert, supaya tetap jalan dengan python -O): gagal keras kalau syarat #15 tidak terpenuhi.
    if set(grup[idx_train]) & set(grup[idx_test]):
        sys.exit("GAGAL: kelompok parafrase terpecah ke train dan test")
    for nama, bagian in (("train", train), ("test", test)):
        if kurang := set(LABELS) - set(bagian["intent"]):
            sys.exit(f"GAGAL: intent tidak muncul di {nama}: {sorted(kurang)}")
    return train, test, grup


if __name__ == "__main__":
    df = pd.read_csv(ROOT / "data/dataset_intent.csv", dtype=str)
    train, test, grup = split(df)
    train.to_csv(ROOT / "data/train.csv", index=False)
    test.to_csv(ROOT / "data/test.csv", index=False)

    ukuran = np.bincount(grup)
    print(f"{len(df)} baris -> train {len(train)} ({len(train) / len(df):.1%}), test {len(test)} ({len(test) / len(df):.1%})")
    print(f"kelompok parafrase (cosine >= {AMBANG_PARAFRASE} + review manual): {(ukuran > 1).sum()} kelompok, "
          f"{ukuran[ukuran > 1].sum()} baris; semuanya utuh di satu sisi")
    for g in np.flatnonzero(ukuran > 1):
        baris = df[grup == g]
        sisi = "train" if baris.index[0] in train.index else "test"
        print(f"  [{sisi}] " + " | ".join(f"{t} ({i})" for t, i in zip(baris["teks"], baris["intent"])))
    jumlah = pd.DataFrame({"train": train["intent"].value_counts(), "test": test["intent"].value_counts()})
    print(jumlah.reindex(LABELS).to_string())
