# Data Science — DS

Generator data transaksi sintetis (120 hari, seed terdokumentasi), EDA, dashboard Streamlit, forecast jumlah order 7 hari (Linear Regression vs baseline rata-rata 7 hari, metrik MAE).

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
streamlit run app.py
```

Semua data di folder ini **sintetis** dan harus diberi label sintetis di dashboard.

## Generator data sintetis
Data UMKM asli tidak tersedia,jadi teransaksi dibuat dengan generator. semua angka asumsi dan sumbernya ada di 'ASUMSI_DATA.md'.

```powershell
cd data-science
python generate_transaksi.py # 120 hari, seed 2026 -> data/*.csv
python validasi_data.py # 15 aturan bisnis harus LULUS
python buat_tabel_asumsi.py # tulis ulang ASUMSI_DATA.md dari config.py
python ekspor_excel.py # opsional:
data/data_sintetis_widi_laundry.xlsx
```
| File di `data/` | Isi |
|---|---|
| `transaksi_sintetis.csv` | 2.490 order bersih, 23 kolom, siap untuk EDA dan
forecast |
| `transaksi_sintetis_mentah.csv` | Versi yang sengaja dikotori untuk latihan
pembersihan |
| `catatan_data_kotor.csv` | Daftar jenis kotoran di file mentah |
Untuk mengubah asumsi: edit `config.py`, jalankan keempat skrip, lalu commit
hasilnya.
Jangan edit CSV secara manual.
