"""Cek keseimbangan kelas dataset intent (#15) -> reports/distribusi_kelas.md.

Isi laporan: jumlah dan persentase per intent, proporsi suara per intent, rasio kelas terbesar:terkecil
untuk dataset lengkap, train, dan test; lalu cek kebocoran test -> train dan luar_topik_uji -> train/test.
Exit 1 kalau rasio > 1,5, suara timpang, atau ada kebocoran.
"""
import sys

import pandas as pd

from validasi_dataset import AMBANG_PARAFRASE, LABELS, ROOT, mirip_tfidf, normalisasi, pasangan_manual

BATAS_RASIO = 1.5
BATAS_SUARA = 0.30  # pelanggan atau petugas < 30% dalam satu intent dianggap timpang


def tabel_distribusi(df):
    """Markdown tabel per intent + daftar masalah."""
    jumlah = df["intent"].value_counts().reindex(LABELS, fill_value=0)
    suara = pd.crosstab(df["intent"], df["suara"]).reindex(index=LABELS, columns=["pelanggan", "petugas"], fill_value=0)
    baris = ["| intent | jumlah | % | pelanggan | petugas | % pelanggan |", "|---|---:|---:|---:|---:|---:|"]
    masalah = []
    for label in LABELS:
        n, p = jumlah[label], suara.loc[label, "pelanggan"]
        porsi = p / n if n else 0
        baris.append(f"| `{label}` | {n} | {n / len(df):.1%} | {p} | {suara.loc[label, 'petugas']} | {porsi:.0%} |")
        if n and min(porsi, 1 - porsi) < BATAS_SUARA:
            masalah.append(f"suara timpang di `{label}` ({porsi:.0%} pelanggan)")
    rasio = jumlah.max() / jumlah.min() if jumlah.min() else float("inf")
    if rasio > BATAS_RASIO:
        masalah.append(f"rasio {rasio:.2f} > {BATAS_RASIO}")
    total_p = (df["suara"] == "pelanggan").mean()
    ringkas = (f"**{len(df)} baris, {(jumlah > 0).sum()} intent.** Terbesar `{jumlah.idxmax()}` ({jumlah.max()}), "
               f"terkecil `{jumlah.idxmin()}` ({jumlah.min()}), **rasio {rasio:.2f}** (batas {BATAS_RASIO}). "
               f"Suara keseluruhan: pelanggan {total_p:.0%}, petugas {1 - total_p:.0%}. "
               "Penulis: " + ", ".join(f"`{k}` {v}" for k, v in df["penulis"].value_counts().items()) + ".")
    return [ringkas, ""] + baris, masalah


def cek_bocor(sumber, nama_sumber, tujuan, nama_tujuan):
    """Kalimat sumber yang sama persis (setelah normalisasi) atau parafrase dekat dengan kalimat tujuan."""
    sim = mirip_tfidf(sumber, tujuan)
    norm_tujuan = {normalisasi(t) for t in tujuan}
    sama = [t for t in sumber if normalisasi(t) in norm_tujuan]
    dekat = [f"{t!r} ~ {tujuan[sim[i].argmax()]!r} ({sim[i].max():.2f})"
             for i, t in enumerate(sumber) if sim[i].max() >= AMBANG_PARAFRASE]
    hasil = [f"- {nama_sumber} -> {nama_tujuan}: kemiripan tertinggi **{sim.max():.2f}**, "
             f"sama persis {len(sama)}, parafrase dekat (cosine >= {AMBANG_PARAFRASE}) {len(dekat)}"]
    return hasil + [f"  - {d}" for d in dekat], sama + dekat


def main():
    data = ROOT / "data"
    df = pd.read_csv(data / "dataset_intent.csv", dtype=str)
    out = ["# Distribusi kelas dataset intent", "",
           "Dibuat otomatis oleh `scripts/cek_keseimbangan.py`. Jangan diedit manual.", "",
           f"Aturan: rasio kelas terbesar:terkecil <= {BATAS_RASIO} dianggap seimbang; "
           f"suara pelanggan/petugas < {BATAS_SUARA:.0%} dalam satu intent dianggap timpang.", ""]
    semua_masalah = []

    tabel, masalah = tabel_distribusi(df)
    semua_masalah += masalah
    out += ["## Dataset lengkap (`data/dataset_intent.csv`)", "", *tabel, ""]
    out += ["### Sebelum dan sesudah penanganan", "",
            ("Tidak ada masalah keseimbangan, jadi **tidak ada penanganan**: distribusi sesudah = sebelum "
             "(tabel di atas). Tidak memakai oversampling/duplikasi.") if not masalah else
            "Perlu penanganan (tambah contoh asli untuk kelas/suara yang kurang, lalu jalankan ulang):\n"
            + "\n".join(f"- {m}" for m in masalah), ""]

    split = [p for p in (data / "train.csv", data / "test.csv") if p.exists()]
    if len(split) == 2:
        train, test = (pd.read_csv(p, dtype=str) for p in split)
        for nama, bagian in (("Train (`data/train.csv`)", train), ("Test (`data/test.csv`)", test)):
            tabel, masalah = tabel_distribusi(bagian)
            semua_masalah += [f"{nama}: {m}" for m in masalah]
            out += [f"## {nama}", "", *tabel, ""]
        uji = pd.read_csv(data / "luar_topik_uji.csv", dtype=str)["teks"].tolist()
        out += ["## Cek kebocoran", ""]
        for args in ((test["teks"].tolist(), "test", train["teks"].tolist(), "train"),
                     (uji, "luar_topik_uji", train["teks"].tolist(), "train"),
                     (uji, "luar_topik_uji", test["teks"].tolist(), "test")):
            baris, bocor = cek_bocor(*args)
            out += baris
            semua_masalah += [f"bocor {args[1]} -> {args[3]}: {b}" for b in bocor]
        sisi = {normalisasi(t): "train" for t in train["teks"]} | {normalisasi(t): "test" for t in test["teks"]}
        manual = pasangan_manual()
        nyebrang = [f"{a!r} ({sisi[normalisasi(a)]}) ~ {b!r} ({sisi[normalisasi(b)]})"
                    for a, b in manual if sisi[normalisasi(a)] != sisi[normalisasi(b)]]
        out.append(f"- pasangan parafrase review manual (`data/parafrase_manual.csv`, sama = ya): {len(manual)}, "
                   f"menyeberang train/test **{len(nyebrang)}**")
        out += [f"  - {n}" for n in nyebrang]
        semua_masalah += [f"pasangan manual menyeberang: {n}" for n in nyebrang]
        out.append("")
    else:
        out += ["_train.csv/test.csv belum ada: jalankan `scripts/split_dataset.py` dulu._", ""]

    (ROOT / "reports").mkdir(exist_ok=True)
    (ROOT / "reports/distribusi_kelas.md").write_text("\n".join(out), encoding="utf-8")
    print("\n".join(out))
    if semua_masalah:
        print("\nGAGAL:\n" + "\n".join(f"- {m}" for m in semua_masalah))
        sys.exit(1)
    print("\nLULUS: seimbang, suara proporsional, tanpa kebocoran.")


if __name__ == "__main__":
    main()
