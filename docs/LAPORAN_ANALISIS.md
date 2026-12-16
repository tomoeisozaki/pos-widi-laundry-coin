# Laporan Analisis Data & Evaluasi Model

**Proyek:** POS Widi Laundry Coin Gatsu — Capstone Asah 2026, tim A26-CS158
**Tanggal analisis:** 14 Desember 2026
**Sumber data:** `data-science/data/transaksi_sintetis.csv` — **data sintetis**, bukan data pelanggan asli
**Periode:** 30 Juli – 26 November 2026 (120 hari)

## Ringkasan eksekutif

| Indikator | Hasil |
|---|---|
| Jumlah order | **2.490 order** dalam 120 hari |
| Pendapatan | **Rp64.161.000** (rata-rata Rp25.767/order) |
| Pemakaian mesin | 2.922 mesin, 5.258 koin |
| Berat cucian | 14.775,8 kg (rata-rata 5,93 kg/order) |
| Validasi data | **15/15 aturan bisnis LULUS** |
| Model intent terpilih | Logistic Regression, **macro-F1 0,8054** (ComplementNB 0,7534) |
| Domain gate | **10/10 pertanyaan luar topik ditolak** |
| Forecast order | MAE Linear Regression **5,60** vs baseline rata-rata 7 hari **3,57** order/hari |

Kesimpulan singkat: data sintetis konsisten dan siap dipakai untuk demonstrasi. Model intent layak dipakai dengan gate dua lapis. Untuk forecast 7 hari, baseline rata-rata 7 hari lebih akurat daripada Linear Regression pada data ini karena pola order mingguan yang kuat; angka ini ditampilkan apa adanya di dashboard.

## 1. Metode dan validasi data

Data dibuat oleh `data-science/generate_transaksi.py` dengan seed **2026** agar dapat direproduksi. Asumsi bisnis (tarif, kapasitas 8 kg/mesin, jam buka 07.00–21.00, probabilitas metode bayar, dan sebagainya) didokumentasikan di `data-science/ASUMSI_DATA.md` dan `data-science/METODE_DATA_SINTETIS.md`.

`validasi_data.py` memeriksa 15 aturan, semuanya **LULUS**:

- nomor order unik;
- berat 1–20 kg dan terisi;
- `jumlah_mesin = ceil(berat / 8)`;
- layanan ada di katalog;
- harga sesuai katalog;
- total = mesin × harga + tambahan;
- total > 0;
- tipe layanan sesuai paket;
- metode bayar hanya Tunai/QRIS;
- order masuk dan diambil saat toko buka;
- waktu siap setelah waktu masuk;
- waktu diambil setelah waktu siap;
- status sesuai waktu pengambilan;
- pengambilan dalam batas simpan.

Tidak ada hari bolong: 120 tanggal unik dari 30 Juli sampai 26 November 2026.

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

### 3.1 Data dan setup

- Dataset: `ai-service/dataset_intent.json`, **78 sampel** berlabel.
- Kelas: `tarif`, `jam_buka`, `kapasitas_mesin`, `estimasi_waktu`, `lokasi`, `metode_bayar`, dan `out_of_domain` (18 sampel).
- Fitur: TF-IDF 1–2 gram.
- Split: 70% latih / 30% uji, stratify, `random_state=42` → 54 latih, 24 uji.
- Model dibandingkan: **Logistic Regression** (C=10) vs **ComplementNB**.
- Metrik utama: **macro-F1** karena jumlah sampel antar-kelas tidak seimbang.

### 3.2 Hasil

| Model | Macro-F1 | Accuracy |
|---|---:|---:|
| **Logistic Regression (C=10)** | **0,8054** | 0,79 |
| ComplementNB | 0,7534 | 0,75 |

Logistic Regression dipilih dan dilatih ulang pada seluruh dataset, lalu disimpan sebagai `ai-service/intent_model.joblib`.

F1 per kelas untuk Logistic Regression pada data uji:

| Kelas | Precision | Recall | F1 |
|---|---:|---:|---:|
| estimasi_waktu | 1,00 | 0,67 | 0,80 |
| jam_buka | 0,75 | 1,00 | 0,86 |
| kapasitas_mesin | 1,00 | 1,00 | 1,00 |
| lokasi | 0,75 | 1,00 | 0,86 |
| metode_bayar | 0,75 | 1,00 | 0,86 |
| out_of_domain | 0,75 | 0,50 | 0,60 |
| tarif | 0,67 | 0,67 | 0,67 |

### 3.3 Domain gate dan uji perilaku

Gate memakai dua lapis:

1. **Kata kunci** — pertanyaan harus memuat kata seputar laundry (cuci, mesin, tarif, jam, alamat, bayar, dan sejenisnya).
2. **Model intent** — hasil klasifikasi tidak boleh `out_of_domain` dan probabilitas keyakinan minimal **0,28**.

Hasil uji langsung ke server `POST /ask`:

- **10/10 pertanyaan luar topik ditolak** dengan jawaban sopan (resep, presiden, saham, kode Python, wisata, bola, obat, hukum Newton, kue, install Windows).
- Empat pertanyaan cepat frontend dijawab dengan intent benar:
  - “Berapa tarif cuci dan kering per mesin?” → `tarif` (confidence 0,807)
  - “Jam buka dan tutup toko?” → `jam_buka` (0,736)
  - “Berapa kapasitas maksimal per mesin?” → `kapasitas_mesin` (0,735)
  - “Apa saja metode pembayaran yang diterima?” → `metode_bayar` (0,676)
- `test_domain_gate.py` lulus 3/3 tes.

### 3.4 Keterbatasan

- Dataset hanya 78 sampel; macro-F1 0,81 masih bisa berubah jika data uji diganti.
- Recall `out_of_domain` pada split hanya 0,50. Gate kata kunci menutup sebagian besar kasus, tetapi pertanyaan luar topik yang kebetulan penuh kata laundry masih berpotensi lolos.
- Basis pengetahuan berupa teks statis. Jika owner mengubah tarif, teks di `dataset_intent.json` harus diperbarui manual.

## 4. Evaluasi forecast jumlah order 7 hari

### 4.1 Setup

- Deret waktu: jumlah order per hari, 120 titik.
- Latih: 113 hari pertama. Uji: **7 hari terakhir** (20–26 November 2026).
- **Model:** Linear Regression pada indeks hari.
- **Baseline:** rata-rata order 7 hari terakhir data latih (nilai konstan).
- Metrik: **MAE (Mean Absolute Error)**, satuan order/hari; semakin kecil semakin baik.

### 4.2 Hasil evaluasi

| Model | MAE (order/hari) |
|---|---:|
| Linear Regression | **5,60** |
| Baseline rata-rata 7 hari | **3,57** |

Aktual 7 hari uji: `15, 17, 23, 20, 14, 20, 17` (rata-rata 18,0).

Prediksi Linear Regression: sekitar `23,5` setiap hari. Baseline memakai nilai `21,0`. Pada periode ini baseline lebih dekat ke aktual karena order bergerak naik-turun mengikuti hari, sedangkan Linear Regression hanya menangkap tren naik dan cenderung **overestimate**.

### 4.3 Forecast 7 hari ke depan

Model dilatih ulang pada seluruh 120 hari, lalu memprediksi 27 November – 3 Desember 2026:

| Tanggal | Prediksi Linear Regression | Baseline 7 hari |
|---|---:|---:|
| 2026-11-27 | 22,5 | 21,0 |
| 2026-11-28 | 22,6 | 21,0 |
| 2026-11-29 | 22,6 | 21,0 |
| 2026-11-30 | 22,6 | 21,0 |
| 2026-12-01 | 22,6 | 21,0 |
| 2026-12-02 | 22,7 | 21,0 |
| 2026-12-03 | 22,7 | 21,0 |

### 4.4 Interpretasi dan rekomendasi

1. **Untuk demo dan operasional jangka pendek, gunakan baseline rata-rata 7 hari** karena MAE-nya lebih rendah pada data ini.
2. Linear Regression pada indeks hari terlalu sederhana: ia tidak tahu bahwa Minggu/Sabtu ramai dan Selasa/Rabu sepi. Model ini tetap dipertahankan sebagai pembanding sesuai kebutuhan proyek, bukan sebagai satu-satunya dasar keputusan.
3. Jika ingin meningkatkan model, tambahkan fitur hari-dalam-minggu, hari libur, dan lag order; gunakan validasi bergulir (rolling-origin) dengan lebih dari satu jendela 7 hari. MAE dari satu split 7 hari sangat sensitif terhadap variasi.
4. Dashboard menampilkan kedua nilai MAE dan selisihnya tanpa mengubah hasil agar baseline terlihat lebih baik. Ini disengaja: laporan harus jujur, bukan mencari angka yang bagus.

## 5. Keterbatasan umum

- Seluruh data **sintetis**; pola dan angka tidak boleh dipakai sebagai klaim kinerja UMKM nyata.
- Data 120 hari cukup untuk demonstrasi, tetapi belum cukup untuk model musiman yang stabil.
- Evaluasi intent memakai split acak kecil; evaluasi forecast memakai satu jendela uji 7 hari.
- Dashboard dan laporan ini tidak menggantikan pembukuan resmi toko.

## 6. Cara mereproduksi

```powershell
cd data-science
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

python validasi_data.py          # 15 aturan harus LULUS
streamlit run app.py             # dashboard + MAE + forecast

cd ..\ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python train_and_eval.py         # bandingkan 2 model, simpan model terbaik
python test_domain_gate.py       # uji gate
```

Angka pada laporan ini dihasilkan dari dataset dan model yang sama dengan yang dipakai dashboard. Jika `config.py` atau dataset diubah, jalankan ulang generator, validasi, dan pelatihan sebelum memperbarui laporan.
