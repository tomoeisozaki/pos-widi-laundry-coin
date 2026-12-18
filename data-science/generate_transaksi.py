"""
generate_transaksi.py -membuat data transaksi SINTESIS Widi Laundry Coin Gatsu.
Data transaksi ini dibuat berdasarkan asumsi bisnis, dan bukan data transaksi asli UMKM.
"""

import math
from pathlib import Path

import numpy as np
import pandas as pd

import config as C

rng = np.random.default_rng(C.SEED)
FOLDER_DATA = Path(__file__).parent / "data"
NAMA_HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]

def pilih(porsi: dict):
    """Pilih salah satu kunci dari dict berdasarkan bobotnya"""
    kunci = list(porsi)
    bobot = np.array(list(porsi.values()), dtype=float)
    return kunci[rng.choice(len(kunci), p=bobot / bobot.sum())]

def waktu_masuk(tanggal: pd.Timestamp) -> pd.Timestamp:
    jam = pilih(C.BOBOT_JAM)
    return tanggal + pd.Timedelta(hours=jam, minutes=rng.integers(0, 60))

def jumlah_order(hari_ke, tanggal):
    if tanggal.strftime("%Y-%m-%d") in C.HARI_TUTUP:
        return 0
    rata2 = C.RATA2_ORDER_AWAL + (C.RATA2_ORDER_AKHIR - C.RATA2_ORDER_AWAL) * hari_ke / (C.JUMLAH_HARI - 1)
    rata2 *= C.FAKTOR_HARI[tanggal.day_of_week]
    rata2 *= C.HARI_KHUSUS.get(tanggal.strftime("%Y-%m-%d"), 1.0)
    return int(rng.poisson(rata2))

def acak_berat(segmen):
    rata2, sd = C.BERAT_SEGMEN[segmen]
    return float(np.clip(round(rng.normal(rata2, sd), 1), C.BERAT_MIN, C.BERAT_MAX))

def durasi_proses(layanan):
    menit = rng.integers(0, C.ANTRIAN_MAKS_MENIT + 1)
    if "Cuci" in layanan: menit += max(25, rng.normal(*C.DURASI_CUCI))
    if "Kering" in layanan: menit += max(30, rng.normal(*C.DURASI_KERING))
    if "Turunin" in layanan: menit += C.TAMBAHAN_TURUNIN_MENIT
    if "Lipat" in layanan: menit += C.TAMBAHAN_LIPAT_MENIT
    return int(round(menit))

def jeda_ambil(tipe,setuju_kontak):
    if tipe == "self_service":
        return int(rng.integers(0, C.JEDA_SELF_SERVICE_MAKS_MENIT + 1))
    P = C.JEDA_DENGAN_KONTAK if setuju_kontak else C.JEDA_TANPA_KONTAK
    U = rng.uniform()
    if U < P["tidak_diambil"]: return None
    if U < P["tidak_diambil"] + P["telat_24jam"]: return int(rng.uniform(24*60, C.BATAS_SIMPAN_HARI*24*60))
    jam = min(23.5, rng.lognormal(math.log(P["median_jam"]), 0.7))
    return int(jam * 60)

def geser_ke_jam_buka(waktu):
    if waktu.hour >= C.JAM_TUTUP:
        return waktu.normalize() + pd.Timedelta(days=1, hours=C.JAM_BUKA, minutes=waktu.minute)
    if waktu.hour < C.JAM_BUKA:
        return waktu.normalize() + pd.Timedelta(hours=C.JAM_BUKA, minutes=waktu.minute)
    return waktu

def buat_order():
    mulai = pd.Timestamp(C.TANGGAL_MULAI)
    akhir_data = mulai + pd.Timedelta(days=C.JUMLAH_HARI)
    pelanggan_per_segmen = {s: [] for s in C.PORSI_SEGMEN}
    kontak_pelanggan = {}
    nomor_pelanggan = 0
    baris = []
    for hari_ke in range(C.JUMLAH_HARI):
        tanggal = mulai + pd.Timedelta(days=hari_ke)
        daftar_masuk = sorted(waktu_masuk(tanggal) for _ in range(jumlah_order(hari_ke, tanggal)))

        for urut, masuk in enumerate(daftar_masuk, start=1):
            #1)Pelanggan : lama atau baru
            segmen = pilih(C.PORSI_SEGMEN)
            lama = pelanggan_per_segmen[segmen]
            if lama and rng.random() < C.PELUANG_PELANGGAN_LAMA[segmen]:
                id_pel = lama[rng.integers(len(lama))]
            else:
                nomor_pelanggan += 1
                id_pel = f"PLG-{nomor_pelanggan:04d}"
                lama.append(id_pel)
            #2) Layanan, tipe,kontak
            layanan = pilih(C.PORSI_LAYANAN)
            tipe = "jasa_petugas" if layanan in C.PAKET_JASA_PETUGAS else "self_service"
            if id_pel not in kontak_pelanggan:
                kontak_pelanggan[id_pel] = bool(rng.random() < C.PELUANG_SETUJU_KONTAK[tipe])
            setuju = kontak_pelanggan[id_pel]
            #3) Berat, mesin, biaya
            berat = acak_berat(segmen)
            mesin = math.ceil(berat / C.KAPASITAS_MESIN_KG)
            ada_cuci = "Cuci" in layanan
            sabun = bool(ada_cuci and rng.random() < C.PELUANG_BELI_SABUN)
            pelembut = bool(ada_cuci and rng.random() < C.PELUANG_BELI_PELEMBUT)
            # Untuk simulasi historis ini, pembelian diasumsikan satu sachet per mesin.
            # Kuantitas direkam terpisah agar rumus biaya sesuai kasir terbaru.
            sabun_qty = mesin if sabun else 0
            pelembut_qty = mesin if pelembut else 0
            biaya_tambahan = sabun_qty * C.HARGA_SABUN + pelembut_qty * C.HARGA_PELEMBUT
            total = mesin * C.KATALOG[layanan] + biaya_tambahan

            # 4) waktu siap dan diambil
            siap = masuk + pd.Timedelta(minutes=durasi_proses(layanan))
            jeda = jeda_ambil(tipe, setuju)
            diambil = None if jeda is None else geser_ke_jam_buka(siap + pd.Timedelta(minutes=jeda))
            if diambil is not None and diambil > akhir_data:
                diambil = None
            status = "Sudah diambil" if diambil is not None else "Siap diambil"
            batas = siap + pd.Timedelta(days=C.BATAS_SIMPAN_HARI)
            lewat_batas = diambil is None and akhir_data > batas

            baris.append({
                "no_order": f"WLG-{tanggal:%Y%m%d}-{urut:03d}",
                "tanggal": tanggal.date().isoformat(),
                "hari": NAMA_HARI[tanggal.day_of_week],
                "waktu_masuk": masuk,
                "id_pelanggan": id_pel,
                "segmen_pelanggan": segmen,
                "setuju_kontak": setuju,
                "berat_kg": berat,
                "jumlah_mesin": mesin,
                "layanan": layanan,
                "tipe_layanan": tipe,
                "harga_per_mesin": C.KATALOG[layanan],
                "jumlah_koin": mesin * C.KOIN_PER_MESIN[layanan],
                "sabun": sabun,
                "pelembut": pelembut,
                "sabun_qty": sabun_qty,
                "pelembut_qty": pelembut_qty,
                "biaya_tambahan": int(biaya_tambahan),
                "total": int(total),
                "metode_bayar": pilih(C.PORSI_METODE_BAYAR),
                "waktu_siap": siap,
                "waktu_diambil": diambil,
                "status_akhir": status,
                "lewat_batas_simpan": lewat_batas,
                "sumber_data": "SINTETIS",
            })
    df = pd.DataFrame(baris)
    for kolom in ["waktu_masuk", "waktu_siap", "waktu_diambil"]:
        df[kolom] = pd.to_datetime(df[kolom]).dt.strftime("%Y-%m-%d %H:%M").fillna("")
    return df

def buat_data_kotor(df: pd.DataFrame):
    """Salinan dengan ~1% masalah yang sengaja dibuat, untuk latihan data wrangling."""
    kotor = df.copy()
    n = max(1, int(len(df) * C.PROPORSI_DATA_KOTOR))
    a, b, c, d = np.array_split(rng.choice(len(df), size=n * 4, replace=False), 4)
    kotor.loc[a, "berat_kg"] = np.nan                                     # berat kosong
    kotor.loc[b, "layanan"] = kotor.loc[b, "layanan"].str.lower() + " "   # teks tidak seragam
    kotor.loc[c, "total"] = -kotor.loc[c, "total"]                        # total negatif
    kotor = pd.concat([kotor, kotor.loc[d]], ignore_index=True)           # baris duplikat
    kotor = kotor.sample(frac=1, random_state=C.SEED).reset_index(drop=True)
    catatan = pd.DataFrame({
        "jenis_masalah": ["berat_kg kosong", "teks layanan tidak seragam",
                          "total negatif", "baris duplikat"],
        "jumlah_baris": [len(a), len(b), len(c), len(d)],
    })
    return kotor, catatan


def main():
    FOLDER_DATA.mkdir(exist_ok=True)
    df = buat_order()
    df.to_csv(FOLDER_DATA / "transaksi_sintetis.csv", index=False)
    kotor, catatan = buat_data_kotor(df)
    kotor.to_csv(FOLDER_DATA / "transaksi_sintetis_mentah.csv", index=False)
    catatan.to_csv(FOLDER_DATA / "catatan_data_kotor.csv", index=False)
    print(f"{len(df)} order | {df['id_pelanggan'].nunique()} pelanggan | "
          f"{df['tanggal'].min()} s.d. {df['tanggal'].max()}")


if __name__ == "__main__":
    main()



