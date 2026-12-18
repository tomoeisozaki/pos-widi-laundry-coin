"""
validasi_data.py - Mengecek data transaksi terhadap aturan bisnis.
    python validasi_data.py                       # data/transaksi_sintetis.csv
    python validasi_data.py ekspor_aplikasi.csv   # CSV lain, mis. ekspor aplikasi
"""
import math
import sys

import pandas as pd

import config as C


def cek_semua(df: pd.DataFrame) -> list:
    masuk = pd.to_datetime(df["waktu_masuk"])
    siap = pd.to_datetime(df["waktu_siap"])
    ambil = pd.to_datetime(df["waktu_diambil"], errors="coerce")
    mesin_benar = df["berat_kg"].apply(
        lambda b: math.ceil(b / C.KAPASITAS_MESIN_KG) if pd.notna(b) else -1)
    tipe_benar = df["layanan"].apply(
        lambda l: "jasa_petugas" if l in C.PAKET_JASA_PETUGAS else "self_service")
    total_benar = df["jumlah_mesin"] * df["harga_per_mesin"] + df["biaya_tambahan"]
    sabun_qty = pd.to_numeric(df.get("sabun_qty", df["jumlah_mesin"].where(df["sabun"].eq(True), 0)), errors="coerce")
    pelembut_qty = pd.to_numeric(df.get("pelembut_qty", df["jumlah_mesin"].where(df["pelembut"].eq(True), 0)), errors="coerce")
    qty_salah = (sabun_qty.isna() | pelembut_qty.isna() | (sabun_qty < 0) | (pelembut_qty < 0) |
                 (sabun_qty % 1 != 0) | (pelembut_qty % 1 != 0) |
                 (sabun_qty.gt(0) != df["sabun"].eq(True)) | (pelembut_qty.gt(0) != df["pelembut"].eq(True)))

    # (nama aturan, deret True/False: True = baris MELANGGAR)
    return [
        ("no_order unik", df["no_order"].duplicated()),
        ("berat 1-20 kg dan terisi", ~df["berat_kg"].between(C.BERAT_MIN, C.BERAT_MAX)),
        ("jumlah_mesin = ceil(berat/8)", df["jumlah_mesin"] != mesin_benar),
        ("layanan ada di katalog", ~df["layanan"].isin(C.KATALOG)),
        ("harga sesuai katalog", df["harga_per_mesin"] != df["layanan"].map(C.KATALOG)),
        ("total = mesin x harga + tambahan", df["total"] != total_benar),
        ("kuantitas sachet valid", qty_salah),
        ("biaya tambahan = jumlah sachet x harga", df["biaya_tambahan"] != sabun_qty * C.HARGA_SABUN + pelembut_qty * C.HARGA_PELEMBUT),
        ("total > 0", df["total"] <= 0),
        ("tipe layanan sesuai paket", df["tipe_layanan"] != tipe_benar),
        ("metode bayar Tunai/QRIS", ~df["metode_bayar"].isin(C.METODE_BAYAR)),
        ("order masuk saat toko buka", ~masuk.dt.hour.between(C.JAM_BUKA, C.JAM_TUTUP - 1)),
        ("diambil saat toko buka", ambil.notna() & ~ambil.dt.hour.between(C.JAM_BUKA, C.JAM_TUTUP - 1)),
        ("waktu_siap > waktu_masuk", siap <= masuk),
        ("waktu_diambil >= waktu_siap", ambil.notna() & (ambil < siap)),
        ("status sesuai waktu_diambil",
         (ambil.notna() & (df["status_akhir"] != "Sudah diambil")) |
         (ambil.isna() & (df["status_akhir"] != "Siap diambil"))),
        ("diambil dalam batas simpan",
         ambil.notna() & (ambil - siap > pd.Timedelta(days=C.BATAS_SIMPAN_HARI))),
    ]


if __name__ == "__main__":
    path = sys.argv[1] if len(sys.argv) > 1 else "data/transaksi_sintetis.csv"
    df = pd.read_csv(path)
    print(f"Memeriksa {path} ({len(df)} baris)\n")
    lulus_semua = True
    for nama, salah in cek_semua(df):
        n = int(salah.sum())
        lulus_semua &= n == 0
        print(f"  {nama:<36} {'LULUS' if n == 0 else f'GAGAL ({n} baris)'}")
    print("\nSEMUA ATURAN TERPENUHI" if lulus_semua else "\nADA ATURAN YANG DILANGGAR")
    sys.exit(0 if lulus_semua else 1)
