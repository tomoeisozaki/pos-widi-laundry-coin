"""Buat reports/sampel_review.md untuk review manusia (#5): 5 contoh acak per intent (seed 2026),
semua contoh tulisan Putu (dari intents.json), dan seluruh luar_topik_uji.csv."""
import pandas as pd

from validasi_dataset import LABELS, ROOT

SEED = 2026

d = pd.read_csv(ROOT / "data/dataset_intent.csv", dtype=str)
u = pd.read_csv(ROOT / "data/luar_topik_uji.csv", dtype=str)
putu = d[d["penulis"] == "putu"]
out = ["# Sampel review dataset intent (#5)", "",
       "Dibuat otomatis oleh `scripts/sampel_review.py`. Reviewer: Ida Bagus dan Putu. "
       "Koreksi ditulis sebagai komentar PR atau langsung di `data/dataset_intent.csv`, lalu jalankan ulang "
       "validasi, split, dan cek keseimbangan.", "",
       f"Total {len(d)} baris, {d['intent'].nunique()} intent. Penulis: "
       + ", ".join(f"`{k}` {v}" for k, v in d["penulis"].value_counts().items()) + ".", "",
       "Yang perlu dicek: label benar, kalimat terdengar wajar untuk petugas/pelanggan di Denpasar, "
       "kata Bali tepat makna, dan tidak ada data pelanggan asli.", ""]

for label in LABELS:
    g = d[d["intent"] == label]
    out += [f"## `{label}` ({len(g)} contoh: {(g['suara'] == 'pelanggan').sum()} pelanggan, "
            f"{(g['suara'] == 'petugas').sum()} petugas)", "", "| teks | suara | penulis |", "|---|---|---|"]
    out += [f"| {r.teks} | {r.suara} | {r.penulis} |" for r in g.sample(5, random_state=SEED).itertuples()] + [""]

out += [f"## Contoh tulisan Putu ({len(putu)} baris, dari `contoh_pelanggan`/`contoh_petugas` di intents.json)", "",
        "Dipakai sebagai acuan gaya bahasa untuk draf AI.", "", "| intent | teks | suara |", "|---|---|---|"]
out += [f"| `{r.intent}` | {r.teks} | {r.suara} |" for r in putu.itertuples()] + [""]

out += ["## `luar_topik_uji.csv` (khusus uji domain gate #23, tidak ikut train/test)", "",
        "| teks | kategori |", "|---|---|"] + [f"| {r.teks} | {r.kategori} |" for r in u.itertuples()]

(ROOT / "reports/sampel_review.md").write_text("\n".join(out) + "\n", encoding="utf-8")
print(f"reports/sampel_review.md: {len(LABELS) * 5} sampel, {len(putu)} baris Putu, {len(u)} uji luar topik")
