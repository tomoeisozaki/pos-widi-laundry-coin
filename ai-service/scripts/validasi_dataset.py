"""Validasi dataset intent (#13). Cetak LULUS/GAGAL per aturan, exit 1 kalau ada yang GAGAL.

Jalankan dari mana saja: python ai-service/scripts/validasi_dataset.py [dataset.csv] [luar_topik_uji.csv]
"""
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

ROOT = Path(__file__).resolve().parents[1]
# Satu-satunya sumber nama label: intents.json (dibuat dari spreadsheet tim, jangan diketik ulang).
LABELS = list(json.loads((ROOT / "data/intents.json").read_text(encoding="utf-8"))["intents"])
KOLOM = ["teks", "intent", "suara", "penulis"]
KOLOM_UJI = ["teks", "kategori"]
SUARA = {"pelanggan", "petugas"}
PENULIS = {"ida_bagus", "putu", "draf_ai_direview"}
MINIMUM = {label: 60 if label == "luar_layanan" else 50 for label in LABELS}
MIN_UJI = 10
# Plan awal 0,9; diturunkan ke 0,8 karena pasangan 0,80-0,89 masih parafrase jelas
# (mis. "denda telat ambil ada ga" ~ "apakah ada denda telat ambil") dan tidak ada pasangan beda label.
AMBANG_PARAFRASE = 0.8


def normalisasi(teks):
    return " ".join(re.sub(r"[^\w\s]", " ", teks.lower()).split())


def baca(path):
    if not Path(path).exists():
        return [f"file tidak ada: {path}"], []
    with open(path, newline="", encoding="utf-8") as f:
        reader = csv.reader(f)
        return next(reader, []), [baris for baris in reader if baris]


def pasangan_manual():
    """Pasangan parafrase hasil review manual (sama = ya): wajib satu sisi saat split, walau skor TF-IDF < ambang."""
    path = ROOT / "data/parafrase_manual.csv"
    if not path.exists():
        return []
    with open(path, newline="", encoding="utf-8") as f:
        return [(r["teks_a"], r["teks_b"]) for r in csv.DictReader(f) if r["sama"] == "ya"]


def mirip_tfidf(a, b):
    """Matriks cosine TF-IDF char n-gram antara daftar teks a dan b (sama dengan split_dataset.py)."""
    vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5)).fit(a + b)
    return cosine_similarity(vec.transform(a), vec.transform(b))


def validasi(path_data, path_uji):
    hasil = []

    def cek(nama, gagal):
        hasil.append((nama, not gagal))
        print(f"{'LULUS' if not gagal else 'GAGAL'}  {nama}")
        for g in gagal[:10]:
            print(f"       - {g}")
        if len(gagal) > 10:
            print(f"       ... dan {len(gagal) - 10} lagi")

    header, rows = baca(path_data)
    cek(f"kolom persis {','.join(KOLOM)}", [] if header == KOLOM else [f"header: {header}"])
    rows = [r for r in rows if len(r) == len(KOLOM)] if header == KOLOM else []
    cek("tidak ada sel kosong / jumlah kolom salah",
        [f"baris {i + 2}: {r}" for i, r in enumerate(baca(path_data)[1]) if len(r) != len(KOLOM) or not all(c.strip() for c in r)])

    intents = Counter(r[1] for r in rows)
    cek("semua intent ada di intents.json", [f"label asing: {l}" for l in intents if l not in LABELS])
    cek(f"ke-{len(LABELS)} intent muncul", [f"tidak ada: {l}" for l in LABELS if l not in intents])
    cek("suara hanya pelanggan/petugas", [f"{r[0]!r}: {r[2]}" for r in rows if r[2] not in SUARA])
    cek("penulis hanya " + "/".join(sorted(PENULIS)), [f"{r[0]!r}: {r[3]}" for r in rows if r[3] not in PENULIS])

    seen = {}
    dup = []
    for r in rows:
        n = normalisasi(r[0])
        if n in seen:
            dup.append(f"{r[0]!r} ({r[1]}) = {seen[n]!r}")
        else:
            seen[n] = r[0]
    cek("tidak ada duplikat setelah normalisasi", dup)

    cek("jumlah per intent >= 50 (luar_layanan >= 60)",
        [f"{l}: {intents[l]} < {MINIMUM[l]}" for l in LABELS if intents[l] < MINIMUM[l]])

    header_uji, uji = baca(path_uji)
    cek(f"luar_topik_uji: kolom persis {','.join(KOLOM_UJI)} dan tidak ada sel kosong",
        ([] if header_uji == KOLOM_UJI else [f"header: {header_uji}"])
        + [f"{r}" for r in uji if len(r) != len(KOLOM_UJI) or not all(c.strip() for c in r)])
    cek(f"luar_topik_uji: minimal {MIN_UJI} pertanyaan", [] if len(uji) >= MIN_UJI else [f"hanya {len(uji)}"])
    teks_uji = [r[0] for r in uji]
    cek("luar_topik_uji: tidak ada yang sama dengan dataset",
        [t for t in teks_uji if normalisasi(t) in seen])
    if teks_uji and rows:
        sim = mirip_tfidf(teks_uji, [r[0] for r in rows])
        dekat = [f"{t!r} ~ {rows[j][0]!r} ({sim[i, j]:.2f})"
                 for i, t in enumerate(teks_uji) for j in [sim[i].argmax()] if sim[i, j] >= AMBANG_PARAFRASE]
    else:
        dekat = []
    cek(f"luar_topik_uji: tidak ada parafrase dekat (cosine >= {AMBANG_PARAFRASE})", dekat)

    header_m, manual = baca(ROOT / "data/parafrase_manual.csv")
    if header_m and not header_m[0].startswith("file tidak ada"):
        cek("parafrase_manual: kolom teks_a,teks_b,skor,sama dan sama hanya ya/tidak",
            ([] if header_m == ["teks_a", "teks_b", "skor", "sama"] else [f"header: {header_m}"])
            + [f"{r}" for r in manual if len(r) != 4 or r[3] not in ("ya", "tidak")])
        cek("parafrase_manual: semua kalimat ada di dataset (tidak basi setelah koreksi)",
            [t for r in manual for t in r[:2] if normalisasi(t) not in seen])

    print(f"\n{len(rows)} baris, {len(intents)} intent; {len(uji)} pertanyaan uji luar topik")
    return all(ok for _, ok in hasil)


if __name__ == "__main__":
    data = sys.argv[1] if len(sys.argv) > 1 else ROOT / "data/dataset_intent.csv"
    uji = sys.argv[2] if len(sys.argv) > 2 else ROOT / "data/luar_topik_uji.csv"
    sys.exit(0 if validasi(data, uji) else 1)
