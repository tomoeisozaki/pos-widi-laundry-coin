# Data Science — DS

Generator data transaksi sintetis (120 hari, seed terdokumentasi), EDA, kamus data (`KAMUS_DATA.md`), dashboard Streamlit, dan forecast jumlah order 7 hari (Linear Regression dengan vs tanpa fitur hari dalam seminggu vs baseline rata-rata 7 hari, metrik MAE).

```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# Linux / macOS
# source .venv/bin/activate

pip install -r requirements.txt
streamlit run app.py
```

Buka `http://localhost:8501`. Semua data di folder ini **sintetis** dan dashboard menampilkan banner "PERHATIAN: DATA SINTETIS" di bagian atas.

## Dashboard (`app.py`)

- Membaca `data/transaksi_sintetis.csv` (opsional unggah CSV lain lewat sidebar; CSV harus punya kolom `tanggal`, `layanan`, `berat_kg`, `jumlah_mesin`, `total` — pesan error menyebutkan kolom yang kurang).
- Filter rentang tanggal dan filter jenis layanan di sidebar, plus validasi bila tanggal awal melebihi tanggal akhir.
- KPI total order, pendapatan, dan pemakaian mesin — semua diberi label sintetis.
- Tren order harian dan tabel layanan terlaris.
- **Forecast 7 hari.** Dashboard memakai `forecast/forecast_order.py` untuk membandingkan Linear Regression (dengan vs tanpa fitur hari dalam seminggu pada split waktu yang sama) serta baseline rata-rata 7 hari. MAE dihitung dari blok uji berjalan, beserta selisih MAE pengaruh fitur hari. Hasil prediksi ditampilkan dalam tabel dan grafik.
- **Kamus data (`KAMUS_DATA.md`).** Dokumentasi lengkap 25 kolom transaksi sintetis, dataset intent (`ai-service/data/`), dan file keluaran forecast (`forecast/`).

## Embed di frontend (iframe)

Halaman Laporan frontend menampilkan `<iframe src="http://localhost:8501/?embed=true">`. Agar dapat di-embed, `data-science/.streamlit/config.toml` menonaktifkan proteksi CORS/XSRF:

```toml
[server]
enableCORS = false
enableXsrfProtection = false
```

Setelan ini hanya untuk demo lokal; jangan dipakai di deployment publik. Jika ingin menjalankan tanpa file config (misal dari root repo):

```bash
streamlit run data-science/app.py --server.port 8501 --server.enableCORS false --server.enableXsrfProtection false
```

Alamat dashboard di frontend bisa diganti lewat `VITE_STREAMLIT_URL` pada `frontend/.env`.

## Uji cepat

Menjalankan seluruh skrip dashboard tanpa browser dan memastikan tidak ada exception:

```bash
python test_app.py
python cek_konsistensi.py
python forecast/forecast_order.py
```

## Generator data sintetis

Data UMKM asli tidak tersedia, jadi transaksi dibuat dengan generator. Semua angka asumsi dan sumbernya ada di `ASUMSI_DATA.md`.

```powershell
cd data-science
python generate_transaksi.py # 120 hari, seed 2026 -> data/*.csv
python validasi_data.py # 17 aturan bisnis harus LULUS
python buat_tabel_asumsi.py # tulis ulang ASUMSI_DATA.md dari config.py
python ekspor_excel.py # opsional: data/data_sintetis_widi_laundry.xlsx
```

| File di `data/` | Isi |
|---|---|
| `transaksi_sintetis.csv` | 2.490 order bersih, 25 kolom, siap untuk EDA dan forecast |
| `transaksi_sintetis_mentah.csv` | Versi yang sengaja dikotori untuk latihan pembersihan |
| `catatan_data_kotor.csv` | Daftar jenis kotoran di file mentah |

Untuk mengubah asumsi: edit `config.py`, jalankan keempat skrip, lalu commit hasilnya. Jangan edit CSV secara manual.

### Sinkronisasi aturan kasir PR #18

Katalog sekarang menerima Cuci + Turunin dan Kering + Turunin, serta biaya tambahan dihitung dari `sabun_qty` dan `pelembut_qty` per sachet. Validator menolak jumlah yang negatif, pecahan, atau tidak cocok dengan biaya. Periode simulasi historis 30 Juli–26 November tetap menggunakan distribusi lima layanan awal dan asumsi satu sachet per mesin untuk pembelian bahan tambahan. Regenerasi menambah dua kolom dan mempertahankan semua nilai dari 23 kolom sebelumnya, sehingga angka EDA dan forecast historis tetap berlaku. Uji terpisah mencakup kombinasi dan kuantitas terbaru. `cek_konsistensi.py` membaca jawaban efektif yang benar-benar dipakai AI service, termasuk penyesuaian aturan pada basis pengetahuan lokal.
