"""
buat_tabel_asumsi.py - Menulis tabel asumsi dari config.py ke ASUMSI_DATA.md
    python buat_tabel_asumsi.py
"""
from pathlib import Path

import config as C


def tampil(nilai) -> str:
    if isinstance(nilai, dict):
        return "; ".join(f"{k}: {tampil(v)}" for k, v in nilai.items())
    if isinstance(nilai, (list, tuple)):
        return ", ".join(tampil(v) for v in nilai)
    if isinstance(nilai, float):
        return f"{nilai:g}"
    return str(nilai)


baris = ["# Asumsi Data Sintetis Widi Laundry Coin Gatsu", "",
         "Data transaksi dibuat oleh tim (SINTETIS), bukan data asli UMKM. "
         "Tabel ini dibuat otomatis dari `config.py`.", ""]
for kelompok in ["Fakta bisnis", "Asumsi generator"]:
    baris += [f"## {kelompok}", "", "| Kode | Nilai | Sumber | Alasan |", "|---|---|---|---|"]
    for kode, (klp, sumber, alasan) in C.SUMBER.items():
        if klp == kelompok:
            baris.append(f"| `{kode}` | {tampil(getattr(C, kode))} | {sumber} | {alasan} |")
    baris.append("")

Path(__file__).with_name("ASUMSI_DATA.md").write_text("\n".join(baris), encoding="utf-8")
print("ASUMSI_DATA.md ditulis:", sum(1 for b in baris if b.startswith("| `")), "parameter")
