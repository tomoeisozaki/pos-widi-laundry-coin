# Laporan Analisis Data & Evaluasi Model

**Proyek:** POS Widi Laundry Coin Gatsu — Capstone Asah 2026, tim A26-CS158
**Tanggal analisis:** 16 Desember 2026
**Sumber data:** `data-science/data/transaksi_sintetis.csv` — **data sintetis**, bukan data pelanggan asli
**Periode:** 30 Juli – 26 November 2026 (120 hari)

## Ringkasan eksekutif

| Indikator | Hasil |
|---|---|
| Jumlah order | **2.490 order** dalam 120 hari |
| Pendapatan | **Rp64.161.000** (rata-rata Rp25.767/order) |
| Pemakaian mesin | 2.922 mesin, 5.258 koin |
| Berat cucian | 14.775,8 kg (rata-rata 5,93 kg/order) |
| Validasi data (18 Desember 2026) | **17/17 aturan bisnis LULUS** dan **25/25 fakta sesuai jawaban efektif AI** |
| Model intent terpilih | Logistic Regression, **macro-F1 uji sintetis 0,6302** (ComplementNB 0,6111) |
| Domain gate | **12/12 pertanyaan luar topik pada set review ditolak** |
| Forecast order | MAE Linear Regression (+ hari) **4,33**, LR tanpa hari **4,56**, baseline rata-rata 7 hari **4,10** order/hari (fitur hari menurunkan MAE **0,23**) |

Kesimpulan singkat: data sintetis konsisten dan siap dipakai untuk demonstrasi. Model intent layak dipakai dengan gate dua lapis. Untuk forecast 7 hari, baseline rata-rata 7 hari lebih akurat daripada Linear Regression pada data ini karena pola order mingguan yang kuat; angka ini ditampilkan apa adanya di dashboard.

## 1. Metode dan validasi data

Data dibuat oleh `data-science/generate_transaksi.py` dengan seed **2026** agar dapat direproduksi. Asumsi bisnis (tarif, kapasitas 8 kg/mesin, jam buka 07.00–21.00, probabilitas metode bayar, dan sebagainya) didokumentasikan di `data-science/ASUMSI_DATA.md` dan `data-science/METODE_DATA_SINTETIS.md`.

`validasi_data.py` memeriksa 17 aturan, semuanya **LULUS**:

- nomor order unik;
- berat 1–20 kg dan terisi;
- `jumlah_mesin = ceil(berat / 8)`;
- layanan ada di katalog;
- harga sesuai katalog;
- total = mesin × harga + tambahan;
- kuantitas sachet berupa bilangan bulat nonnegatif;
- biaya tambahan sesuai kuantitas masing-masing bahan;
- total > 0;
- tipe layanan sesuai paket;
- metode bayar hanya Tunai/QRIS;
- order masuk dan diambil saat toko buka;
- waktu siap setelah waktu masuk;
- waktu diambil setelah waktu siap;
- status sesuai waktu pengambilan;
- pengambilan dalam batas simpan.

Tidak ada hari bolong: 120 tanggal unik dari 30 Juli sampai 26 November 2026.

Pada 18 Desember, dataset diregenerasi dengan dua kolom kuantitas dan aturan biaya terbaru. Semua 23 kolom historis, jumlah order, pendapatan, serta data harian dibandingkan dengan versi Git sebelumnya dan tetap identik. Distribusi layanan masih menggambarkan simulasi periode sebelum perubahan kasir, sementara validator menerima dua kombinasi Turunin baru.

## 2. Profil transaksi

### 2.1 Ringkasan harian dan bulanan

Rata-rata **20,8 order/hari**, minimum 10 dan maksimum 40 order/hari.

| Bulan | Order | Pendapatan |
|---|---:|---:|
| Juli 2026 (mulai 30 Juli) | 27 | Rp895.000 |
| Agustus 2026 | 595 | Rp15.202.000 |
| September 2026 | 631 | Rp16.343.000 |
| Oktober 2026 | 690 | Rp17.866.000 |
| November 2026 (s.d. 26 Nov) | 547 | Rp13.855.000 |
| **Total** | **2.490** | **Rp64.161.000** |

Oktober menjadi bulan dengan order dan pendapatan tertinggi. Angka Juli dan November lebih rendah karena periodenya tidak penuh.

### 2.2 Layanan

| Layanan | Order | Pendapatan | Rata-rata/order |
|---|---:|---:|---:|
| Cuci + Kering | 1.129 | Rp28.152.000 | Rp24.935 |
| Cuci + Kering + Lipat | 489 | Rp18.064.000 | Rp36.941 |
| Cuci + Kering + Turunin | 380 | Rp11.719.000 | Rp30.840 |
| Kering | 263 | Rp3.140.000 | Rp11.939 |
| Cuci | 229 | Rp3.086.000 | Rp13.476 |

**Cuci + Kering** adalah layanan paling sering dipakai (45,3% order). **Cuci + Kering + Lipat** memberi pendapatan per order tertinggi (Rp36.941), sehingga layanan jasa bernilai tambah layak dipromosikan.

### 2.3 Metode bayar, segmen, dan mode

| Kategori | Proporsi |
|---|---|
| Tunai | 60,9% |
| QRIS | 39,1% |
| Keluarga pasien | 51,0% |
| Ibu rumah tangga | 25,2% |
| Anak kos | 23,9% |
| Self service | 1.621 order (65,1%) |
| Jasa petugas | 869 order (34,9%) |

Mayoritas pelanggan memilih self service dan membayar tunai. QRIS tetap signifikan (39,1%), jadi kedua metode harus selalu tersedia.

### 2.4 Pola hari

| Hari | Total order | Rata-rata order/hari |
|---|---:|---:|
| Minggu | 413 | 24,3 |
| Sabtu | 383 | 22,5 |
| Kamis | 398 | 22,1 |
| Jumat | 353 | 20,8 |
| Senin | 342 | 20,1 |
| Rabu | 306 | 18,0 |
| Selasa | 295 | 17,4 |

Minggu, Sabtu, dan Kamis cenderung ramai; Selasa–Rabu paling sepi. Pola ini penting untuk penjadwalan petugas dan stok sabun/pelembut.

### 2.5 Status dan batas simpan

- 2.469 order berstatus **Sudah diambil**.
- 21 order masih **Siap diambil** pada akhir periode.
- 18 order (0,7%) tercatat **lewat batas simpan** 7 hari.
- Median jeda pengambilan: **1,75 jam** untuk pelanggan yang menyetujui kontak, **8,70 jam** untuk yang tidak. Ini korelasi pada data sintetis, bukan bukti sebab-akibat, tetapi mendukung pentingnya persetujuan kontak untuk notifikasi.

## 3. Evaluasi model klasifikasi intent Asisten AI

Dataset yang direview di PR #9 berisi 1.060 kalimat sintetis dan 21 intent. Bagian latih berisi 847 contoh dan bagian uji berisi 213 contoh. Kedua model memakai TF-IDF unigram dan bigram serta lima fold di bagian latih. Setiap kelompok parafrase berada di satu sisi dalam setiap fold.

| Model | Macro-F1 cross-validation | Macro-F1 uji sintetis |
|---|---:|---:|
| Logistic Regression (C=10) | **0,6452** | **0,6302** |
| ComplementNB | 0,5976 | 0,6111 |

Logistic Regression dipilih berdasarkan cross-validation pada bagian latih. Artefak `ai-service/intent_model.joblib` dibuat dari bagian latih dan menyimpan nilai macro-F1 uji yang ditampilkan di `GET /health`.

Pada pengujian ulang 17 Desember 2026, `test_domain_gate.py` lulus 16 tes. Seluruh 12 pertanyaan di `ai-service/data/luar_topik_uji.csv` ditolak pada pengujian domain gate. Set itu disimpan terpisah dari data pelatihan. Karena 204 dari 213 contoh test intent berasal dari draf AI, skor di atas mengukur performa pada data sintetis dan dapat berbeda saat asisten dipakai petugas.

Pada 18 Desember, penutupan checklist menambahkan RAG dengan embedding lokal dan FAISS, serta model klasifikasi sentimen terpisah. Suite AI lulus 19 tes, dan backend juga menolak 12/12 contoh luar topik ketika AI offline. Model sentimen mendapat macro-F1 0,7460 pada 16 ulasan sintetis yang disisihkan dari 60 ulasan latih. Metrik utama klasifikasi intent tetap 0,6302. Rincian eksperimen dan keterbatasannya ada di [README AI](../ai-service/README.md).

## 4. Evaluasi forecast jumlah order 7 hari

Jumlah order harian dihitung dari 120 hari data transaksi sintetis. Evaluasi dimulai setelah 90 hari latih, berjalan per blok 7 hari, dan hanya memakai data sebelum blok yang diprediksi. Untuk mengukur pengaruh fitur hari dalam seminggu pada split waktu yang sama, Linear Regression diuji dalam dua varian (dengan dan tanpa fitur hari) dan dibandingkan dengan baseline rata-rata order 7 hari terakhir. Dashboard menggunakan fungsi evaluasi yang sama.

| Model | MAE (order/hari) |
|---|---:|
| Linear Regression (tanpa hari, hanya tren) | 4,56 |
| Linear Regression (tren + hari dalam seminggu) | 4,33 |
| Baseline rata-rata 7 hari | **4,10** |

Penambahan fitur hari dalam seminggu menurunkan MAE Linear Regression sebesar **0,23 order/hari** (dari 4,56 menjadi 4,33) pada split waktu yang sama. Namun, baseline rata-rata 7 hari tetap memiliki MAE terendah (4,10) pada data sintetis ini. Prediksi tujuh hari dari Linear Regression tersedia bersama [grafik forecast](../data-science/forecast/grafik_forecast.png) dan [tabel hasil evaluasi](../data-science/forecast/hasil_evaluasi.csv).

## 5. Keterbatasan umum

- Seluruh data **sintetis**; pola dan angka tidak boleh dipakai sebagai klaim kinerja UMKM nyata.
- Data 120 hari cukup untuk demonstrasi, tetapi belum cukup untuk model musiman yang stabil.
- Evaluasi intent dan forecast terbatas pada cakupan data sintetis yang dikumpulkan.
- Dashboard dan laporan ini tidak menggantikan pembukuan resmi toko.

## 6. Cara mereproduksi

```powershell
cd data-science
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

python validasi_data.py          # 17 aturan harus LULUS
python cek_konsistensi.py
python forecast/forecast_order.py
streamlit run app.py             # dashboard + MAE + forecast

cd ..\ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python train_and_eval.py         # bandingkan 2 model, simpan model terbaik
python test_domain_gate.py       # uji gate
```

Angka pada laporan ini dihasilkan dari dataset dan model yang sama dengan yang dipakai dashboard. Jika `config.py` atau dataset diubah, jalankan ulang generator, validasi, dan pelatihan sebelum memperbarui laporan.
