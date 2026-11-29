"""cek_pola.py - Cek cepat bahwa pola asumsi muncul di data sintetis."""
import pandas as pd

d = pd.read_csv("data/transaksi_sintetis.csv")

# 1) Efek kontak: order jasa petugas, jeda dari siap ke diambil (jam)
j = d[d.tipe_layanan == "jasa_petugas"].copy()
j["jeda_jam"] = (pd.to_datetime(j.waktu_diambil) - pd.to_datetime(j.waktu_siap)).dt.total_seconds() / 3600
print("Median jeda ambil (jam) per setuju_kontak:")
print(j.groupby("setuju_kontak")["jeda_jam"].median().round(2))

# 2) Rata-rata order per hari dalam seminggu
urutan = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
per_hari = d.groupby(["tanggal", "hari"]).size().groupby("hari").mean().reindex(urutan)
print("\nRata-rata order per hari:")
print(per_hari.round(1))