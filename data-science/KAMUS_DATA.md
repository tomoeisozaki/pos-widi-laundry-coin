# Kamus Data Data Science Widi Laundry Coin Gatsu

> **SINTETIS.** Semua dataset di dokumen ini dibuat oleh tim, bukan data asli UMKM Widi Laundry Coin Gatsu, dan tidak berisi data pelanggan asli. Cara pembuatan data transaksi dijelaskan di `data-science/METODE_DATA_SINTETIS.md`. Cara pembuatan dataset intent dijelaskan di `ai-service/README.md` bagian "Dataset intent".

Fakta bisnis yang dipakai generator (harga paket, kapasitas 8 kg per mesin, jam buka, status, dan lainnya) tersimpan di `data-science/config.py`. Kesamaan fakta itu dengan jawaban chatbot dicek oleh `data-science/cek_konsistensi.py`.

## 1. Dataset transaksi (`data-science/data/transaksi_sintetis.csv`)

2.490 baris, 25 kolom, 1 baris = 1 order, periode 30 Jul–26 Nov 2026 (120 hari), dibuat oleh `generate_transaksi.py` dengan seed 2026. CSV ekspor aplikasi mempunyai kolom inti yang dapat dimuat dashboard serta jumlah sachet dan harga per mesin. Validator lengkap memerlukan kolom waktu dan status dari dataset sintetis. `data/transaksi_sintetis_mentah.csv` memakai kolom yang sama, dengan sekitar 1% data yang sengaja dikotori untuk latihan data wrangling.

| Kolom | Tipe | Cara dibuat / aturan | Contoh |
|---|---|---|---|
| `no_order` | teks | `WLG-` + tanggal + urutan harian 3 digit | WLG-20260730-001 |
| `tanggal` | tanggal (YYYY-MM-DD) | Hari ke-n sejak `TANGGAL_MULAI` | 2026-07-30 |
| `hari` | kategori | Nama hari dari `tanggal` (Senin–Minggu) | Kamis |
| `waktu_masuk` | tanggal-jam (YYYY-MM-DD HH:MM) | Jam dipilih dengan `BOBOT_JAM`, menit acak; selalu dalam jam buka | 2026-07-30 09:16 |
| `id_pelanggan` | teks | Pelanggan lama (`PELUANG_PELANGGAN_LAMA`) atau ID baru `PLG-xxxx`; fiktif | PLG-0001 |
| `segmen_pelanggan` | kategori | Keluarga pasien / Ibu rumah tangga / Anak kos, dipilih dengan `PORSI_SEGMEN` | Ibu rumah tangga |
| `setuju_kontak` | boolean | Ditentukan sekali per pelanggan dengan `PELUANG_SETUJU_KONTAK` | False |
| `berat_kg` | desimal (1 angka di belakang koma) | Distribusi normal `BERAT_SEGMEN`, dibatasi 1–20 kg | 14.5 |
| `jumlah_mesin` | bilangan bulat | `ceil(berat_kg / 8)` | 2 |
| `layanan` | kategori | Salah satu dari 7 kombinasi yang didukung katalog. Lima paket awal disampel pada simulasi historis `PORSI_LAYANAN`. | Cuci + Kering |
| `tipe_layanan` | kategori | `jasa_petugas` jika paket Turunin/Lipat, selain itu `self_service` | self_service |
| `harga_per_mesin` | rupiah (bilangan bulat) | `KATALOG[layanan]` | 20000 |
| `jumlah_koin` | bilangan bulat | `jumlah_mesin × KOIN_PER_MESIN[layanan]` | 4 |
| `sabun` | boolean | `PELUANG_BELI_SABUN`, hanya paket yang ada cucinya | True |
| `pelembut` | boolean | `PELUANG_BELI_PELEMBUT`, hanya paket yang ada cucinya | False |
| `sabun_qty` | bilangan bulat | Jumlah sachet sabun. Dalam simulasi historis diasumsikan satu sachet per mesin jika dibeli. | 2 |
| `pelembut_qty` | bilangan bulat | Jumlah sachet pelembut, 0 jika tidak membeli. Kuantitas di kasir dapat berbeda dari jumlah mesin. | 0 |
| `biaya_tambahan` | rupiah (bilangan bulat) | `sabun_qty × 2.000 + pelembut_qty × 2.000` | 4000 |
| `total` | rupiah (bilangan bulat) | `jumlah_mesin × harga_per_mesin + biaya_tambahan` | 44000 |
| `metode_bayar` | kategori | Tunai / QRIS, dipilih dengan `PORSI_METODE_BAYAR` | QRIS |
| `waktu_siap` | tanggal-jam | `waktu_masuk` + antrean + durasi cuci/kering/turunin/lipat | 2026-07-30 10:44 |
| `waktu_diambil` | tanggal-jam / kosong | `waktu_siap` + jeda (tergantung kontak), digeser ke jam buka; kosong = belum diambil | 2026-07-30 10:59 |
| `status_akhir` | kategori | `Sudah diambil` jika `waktu_diambil` terisi, selain itu `Siap diambil` | Sudah diambil |
| `lewat_batas_simpan` | boolean | Belum diambil dan sudah lebih dari 7 hari sejak siap | False |
| `sumber_data` | teks | Selalu `SINTETIS` | SINTETIS |

`data/catatan_data_kotor.csv`: kolom `jenis_masalah` (teks) dan `jumlah_baris` (bilangan bulat), yaitu daftar kotoran yang sengaja dibuat di file mentah.

## 2. Dataset intent (`ai-service/data/`)

Dibuat dan dijelaskan lengkap oleh tim AI di `ai-service/README.md` bagian "Dataset intent" (issue #5 dan #6, PR #9). Ringkasannya di bawah. Jika ada perbedaan, README `ai-service` yang berlaku.

| File | Kolom | Isi |
|---|---|---|
| `dataset_intent.csv` | `teks`, `intent`, `suara`, `penulis` | 1.060 kalimat: 50 per intent, 60 untuk `luar_layanan` |
| `train.csv`, `test.csv` | sama dengan `dataset_intent.csv` | Hasil `scripts/split_dataset.py` (847 / 213 contoh data). Jangan diedit manual |
| `luar_topik_uji.csv` | `teks`, `kategori` | 12 pertanyaan di luar topik, khusus uji domain gate; tidak ikut train/test |
| `parafrase_manual.csv` | `teks_a`, `teks_b`, `skor`, `sama` | Review manual pasangan kalimat mirip (skor TF-IDF 0,50–0,80) untuk mencegah kebocoran train/test |

| Kolom | Tipe | Contoh | Arti |
|---|---|---|---|
| `teks` | teks | handuk saya ada yang kurang satu | Kalimat yang diketik ke asisten (masukan model) |
| `intent` | kategori | alihkan_petugas | Label (keluaran model); salah satu dari 21 kunci di `ai-service/data/intents.json` |
| `suara` | kategori | pelanggan | `pelanggan` = kalimat pelanggan yang diteruskan petugas; `petugas` = ringkasan/perintah petugas |
| `penulis` | kategori | putu | Asal kalimat: `putu` (42 contoh dari `intents.json`) atau `draf_ai_direview` (1.018 kalimat draf bantuan AI yang direview manusia) |
| `kategori` | kategori | makanan | Hanya di `luar_topik_uji.csv`: jenis topik di luar layanan |
| `skor` | desimal 0–1 | 0.65 | Hanya di `parafrase_manual.csv`: kemiripan TF-IDF kedua kalimat |
| `sama` | ya / tidak | ya | Hanya di `parafrase_manual.csv`: `ya` = parafrase, dikelompokkan agar tidak terpisah ke train dan test |

## 3. Hasil forecast (`data-science/forecast/`)

Dibuat oleh `forecast/forecast_order.py` (todo 31) dari `data/transaksi_sintetis.csv`.

| File | Kolom | Arti |
|---|---|---|
| `prediksi_uji.csv` | `tanggal`, `aktual`, `baseline_7hari`, `linear_regression_tanpa_hari`, `linear_regression` | Jumlah order aktual dan prediksi baseline, LR tanpa fitur hari, serta LR dengan fitur hari di 30 hari data uji |
| `hasil_evaluasi.csv` | `metode`, `MAE` | Rata-rata selisih absolut prediksi dengan aktual (order per hari); makin kecil makin baik |
| `forecast_7_hari.csv` | `tanggal`, `prediksi_order`, `metode`, `sumber_data` | Prediksi jumlah order 7 hari setelah data terakhir; `sumber_data` selalu `SINTETIS` |
| `grafik_forecast.png` | – | Grafik aktual, prediksi uji, dan forecast, berlabel DATA SINTETIS |
