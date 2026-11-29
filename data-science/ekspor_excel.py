"""
ekspor_excel.py - Menggabungkan semua hasil generator ke SATU file Excel untuk Darren.
Jalankan SETELAH generate_transaksi.py:
    python generate_transaksi.py
    python ekspor_excel.py
Keluaran: data/data_sintetis_widi_laundry.xlsx
"""
from pathlib import Path

import pandas as pd

import config as C

FOLDER_DATA = Path(__file__).parent / "data"
FILE_EXCEL = FOLDER_DATA / "data_sintetis_widi_laundry.xlsx"


def tampil(nilai) -> str:
    """Merapikan nilai dict/list/tuple menjadi satu baris teks."""
    if isinstance(nilai, dict):
        return "; ".join(f"{k}: {tampil(v)}" for k, v in nilai.items())
    if isinstance(nilai, (list, tuple)):
        return ", ".join(tampil(v) for v in nilai)
    if isinstance(nilai, float):
        return f"{nilai:g}"
    return str(nilai)


# 1) Baca hasil generator (CSV)
bersih = pd.read_csv(FOLDER_DATA / "transaksi_sintetis.csv")
mentah = pd.read_csv(FOLDER_DATA / "transaksi_sintetis_mentah.csv")
catatan = pd.read_csv(FOLDER_DATA / "catatan_data_kotor.csv")

# 2) Tabel asumsi dari config.py (sumber yang sama dengan ASUMSI_DATA.md)
asumsi = pd.DataFrame(
    [(kode, tampil(getattr(C, kode)), klp, sumber, alasan)
     for kode, (klp, sumber, alasan) in C.SUMBER.items()],
    columns=["kode", "nilai", "kelompok", "sumber", "alasan"],
)

# 3) Lembar keterangan di depan, supaya pembaca tahu ini data SINTETIS
info = pd.DataFrame({"keterangan": [
    "DATA SINTETIS - dibuat tim dengan generator Python (seed tetap), BUKAN data asli UMKM.",
    f"Periode: {bersih['tanggal'].min()} s.d. {bersih['tanggal'].max()} | {len(bersih)} order",
    "transaksi_bersih  : data siap analisis (lolos 15 aturan bisnis)",
    "transaksi_mentah  : salinan dengan ~1% data kotor untuk latihan data wrangling",
    "catatan_kotor     : jenis dan jumlah data kotor yang sengaja dibuat",
    "asumsi            : semua angka generator beserta sumber dan alasannya",
]})

# 4) Tulis semua ke satu file Excel, satu tabel per sheet
with pd.ExcelWriter(FILE_EXCEL, engine="openpyxl") as writer:
    info.to_excel(writer, sheet_name="info", index=False)
    bersih.to_excel(writer, sheet_name="transaksi_bersih", index=False)
    mentah.to_excel(writer, sheet_name="transaksi_mentah", index=False)
    catatan.to_excel(writer, sheet_name="catatan_kotor", index=False)
    asumsi.to_excel(writer, sheet_name="asumsi", index=False)
    for ws in writer.sheets.values():
        ws.freeze_panes = "A2"                                  # baris judul tetap terlihat
        for kolom in ws.columns:                                # lebar kolom menyesuaikan isi
            panjang = max(len(str(sel.value or "")) for sel in kolom[:200])
            ws.column_dimensions[kolom[0].column_letter].width = min(max(10, panjang + 2), 60)

print("File dibuat:", FILE_EXCEL)