# Metode Pembuatan Data Sintetis Widi Laundry Coin Gatsu

> **SINTETIS.** Semua data di folder `data-science/data/` dibuat oleh tim dengan program, bukan dicatat dari transaksi asli UMKM. Angka yang berlabel "Asumsi tim" belum dikonfirmasi oleh PIC (pemilik usaha).

Dokumen ini menjelaskan dasar dan cara pembuatan data transaksi sintetis: dari mana setiap angka berasal, bagaimana satu order dibuat, pola apa yang sengaja dimasukkan, cara memeriksa kebenarannya, dan batas pemakaiannya. Daftar lengkap 42 parameter beserta nilainya ada di `ASUMSI_DATA.md`.

## 1. Ringkasan

| Hal | Nilai |
|---|---|
| Periode | 30 Juli 2026 s.d. 26 November 2026 (120 hari) |
| Jumlah order | 2.490 |
| Jumlah pelanggan unik | 1.365 |
| Rata-rata order per hari | 20,8 (paling sedikit 10, paling banyak 40) |
| Total pendapatan | Rp64.161.000 |
| Seed acak | 2026 (data selalu sama setiap kali dibuat ulang) |
| Validasi | 17 dari 17 aturan bisnis LULUS |

File yang dihasilkan:

| File | Isi |
|---|---|
| `data/transaksi_sintetis.csv` | Data bersih, 2.490 baris, 25 kolom. Dipakai untuk EDA, dashboard, dan forecast. |
| `data/transaksi_sintetis_mentah.csv` | Salinan dengan sekitar 1% data yang sengaja dikotori (2.514 baris). Dipakai untuk latihan pembersihan data. |
| `data/catatan_data_kotor.csv` | Daftar jenis kotoran dan jumlah barisnya. |
| `ASUMSI_DATA.md` | Tabel 42 parameter, nilai, sumber, dan alasannya. |

## 2. Kenapa memakai data sintetis

Use case dan Project Plan tidak menyertakan data transaksi asli. Pencatatan di Widi Laundry Coin Gatsu masih manual, dan tim tidak boleh memakai data pelanggan asli di repo (aturan README tim). Padahal tim membutuhkan data untuk:

- EDA dan dashboard pola transaksi;
- forecast jumlah order 7 hari ke depan;
- menguji alur aplikasi kasir (harga, jumlah mesin, status cucian).

Karena itu tim membuat data tiruan yang **mengikuti aturan bisnis nyata** dari use case, dengan **pola perilaku** yang diasumsikan secara wajar dan didokumentasikan. Dataset global (misalnya Kaggle) tidak dipakai karena harga, paket, kapasitas mesin, dan perilaku pelanggan laundry koin di depan rumah sakit tidak ada yang cocok dengan kasus ini.

## 3. Dasar setiap angka

Setiap angka di `config.py` punya sumber yang tercatat di kamus `SUMBER`. Ada tiga tingkat sumber, dari yang paling kuat:

| Tingkat | Label sumber | Contoh | Boleh diubah? |
|---|---|---|---|
| 1 | **Use case** | Harga 5 paket, maksimal 8 kg per mesin, estimasi selesai sekitar 2 jam, pelanggan utama keluarga pasien | Hanya kalau use case berubah |
| 2 | **Project Plan** | Alur status cucian, dataset 120 hari, seed tetap | Hanya kalau rencana proyek berubah |
| 3 | **Asumsi tim (disetujui, belum dikonfirmasi PIC)** | Jam buka 07.00–21.00, 6 mesin cuci dan 6 pengering, porsi segmen pelanggan, peluang beli sabun | Ya, segera setelah ada angka dari PIC |

Angka di kelompok **Fakta bisnis** (15 parameter) diperiksa terhadap jawaban efektif asisten, termasuk tujuh kombinasi layanan yang berlaku setelah PR #18. Angka di kelompok **Asumsi generator** (27 parameter) mengatur pola acak data historis. Simulasi ini memakai lima paket awal karena periodenya mendahului pembaruan kasir.

Asumsi dipilih dengan tiga pegangan:

1. **Tidak boleh melanggar fakta.** Misalnya order terakhir masuk pukul 19.xx, supaya cucian selesai sebelum toko tutup pukul 21.00.
2. **Masuk akal untuk lokasinya.** Toko berada di depan RS Puri Bunda, jadi keluarga pasien menjadi segmen terbesar, dan jam ramai mengikuti jam besuk.
3. **Membuat masalah use case terlihat di data.** Masalah utama use case adalah cucian terlambat diambil atau ditinggal karena pelanggan tidak dikabari. Karena itu perbedaan perilaku pelanggan yang memberi nomor kontak dan yang tidak sengaja dibuat terukur.

## 4. Alur pembuatan data

Program `generate_transaksi.py` memakai satu generator acak `numpy` dengan seed 2026, lalu mengulang untuk setiap hari dan setiap order.

### 4.1 Jumlah order per hari

```text
rata-rata hari ini = tren (18 di hari pertama -> 22 di hari terakhir)
                     x faktor hari (Senin 0,95 ... Minggu 1,25)
                     x faktor hari khusus (17 Agustus 0,70; 25 September 1,30)
jumlah order      = bilangan acak Poisson dengan rata-rata di atas
```

Distribusi **Poisson** dipakai karena cocok untuk menghitung kejadian (order) dalam satu periode: hasilnya bilangan bulat, tidak pernah negatif, dan naik-turunnya wajar di sekitar rata-rata. Hari yang tercantum di `HARI_TUTUP` (Nyepi) diberi 0 order; Nyepi 2026 (19 Maret) berada di luar periode data, jadi tidak ada hari kosong di dataset ini.

### 4.2 Satu order

Untuk setiap order, program menjalankan langkah berikut secara berurutan:

| Langkah | Kolom yang dibuat | Cara |
|---|---|---|
| 1. Jam masuk | `waktu_masuk` | Jam dipilih berbobot (puncak pukul 08–09 dan 16–17), menit diacak 0–59 |
| 2. Pelanggan | `segmen_pelanggan`, `id_pelanggan` | Segmen dipilih berbobot (keluarga pasien 50%, ibu rumah tangga 25%, anak kos 25%). Lalu ditentukan pelanggan lama atau baru; keluarga pasien jarang kembali (25%), anak kos sering (70%) |
| 3. Layanan | `layanan`, `tipe_layanan`, `harga_per_mesin` | Paket dipilih berbobot (Cuci + Kering 45%). Paket Turunin dan Lipat = jasa petugas, sisanya self-service. Harga dari katalog |
| 4. Kontak | `setuju_kontak` | Ditentukan sekali per pelanggan. Order jasa petugas lebih sering memberi nomor (60%) dibanding self-service (15%), karena pelanggan menitip dan pergi |
| 5. Berat | `berat_kg` | Distribusi normal per segmen (misalnya ibu rumah tangga rata-rata 9 kg, anak kos 4,5 kg), dibulatkan 1 desimal, dibatasi 1–20 kg |
| 6. Mesin dan biaya | `jumlah_mesin`, `jumlah_koin`, `sabun`, `pelembut`, `sabun_qty`, `pelembut_qty`, `biaya_tambahan`, `total` | Mesin = berat / 8 dibulatkan ke atas. Sabun dan pelembut Rp2.000 per sachet; simulasi historis mengasumsikan satu sachet per mesin jika dibeli (peluang 40% dan 30%). Total = mesin × harga paket + biaya berdasarkan kuantitas sachet |
| 7. Bayar | `metode_bayar` | Tunai 60%, QRIS 40% |
| 8. Waktu siap | `waktu_siap` | Antre 0–30 menit + cuci (rata-rata 35 menit) + kering (rata-rata 45 menit) + Turunin 10 menit atau Lipat 30 menit |
| 9. Waktu ambil | `waktu_diambil`, `status_akhir`, `lewat_batas_simpan` | Self-service diambil 0–15 menit setelah siap. Jasa petugas memakai jeda berbeda tergantung kontak (lihat 4.3). Pengambilan di luar jam buka digeser ke jam buka berikutnya |
| 10. Penanda | `no_order`, `tanggal`, `hari`, `sumber_data` | Nomor order `WLG-YYYYMMDD-NNN`; `sumber_data` selalu `SINTETIS` |

### 4.3 Jeda pengambilan, inti masalah use case

Untuk order jasa petugas, jeda dari "Siap diambil" ke "Sudah diambil" diacak dari tiga kemungkinan:

| Kemungkinan | Dengan kontak | Tanpa kontak |
|---|---|---|
| Tidak diambil sama sekali | 0,5% | 4% |
| Terlambat lebih dari 24 jam (sampai 7 hari) | 2% | 10% |
| Diambil di hari yang sama (median) | 1,5 jam | 4 jam |

Jeda normal memakai distribusi **lognormal**: kebanyakan pelanggan datang cukup cepat, tetapi ada ekor panjang pelanggan yang datang jauh lebih lambat. Bentuk ini lebih mirip perilaku nyata dibanding distribusi normal, yang bisa menghasilkan jeda negatif.

### 4.4 Data kotor

Dari data bersih dibuat salinan terpisah dengan 24 baris untuk setiap jenis masalah: `berat_kg` kosong, teks layanan tidak seragam (huruf kecil dan spasi berlebih), `total` negatif, dan baris duplikat. Urutan baris lalu diacak. Data bersih tidak tersentuh.

## 5. Pola yang sengaja dimasukkan dan buktinya di data

| Pola | Asumsi | Hasil di data |
|---|---|---|
| Tren naik pelan | Rata-rata 18 → 22 order per hari | 30 hari pertama rata-rata 18,3, 30 hari terakhir 21,1 |
| Jam ramai | Puncak jam besuk pagi dan pulang kerja | Order terbanyak pukul 08.00 (276) dan 09.00 (265), lalu 16.00–17.00 (236–237) |
| Segmen | Keluarga pasien 50% | 51,0% keluarga pasien, 25,2% ibu rumah tangga, 23,9% anak kos |
| Berat per segmen | Ibu rumah tangga paling berat | Rata-rata 9,2 kg (ibu rumah tangga), 5,0 kg (keluarga pasien), 4,5 kg (anak kos) |
| Kebutuhan mesin | ceil(berat/8) | 2.067 order 1 mesin, 414 order 2 mesin, 9 order 3 mesin |
| Efek kontak | Yang dikabari mengambil lebih cepat | Median jeda jasa petugas 1,75 jam dengan kontak vs 8,7 jam tanpa kontak; terlambat > 24 jam 1,6% vs 9,7% |
| Cucian tertinggal | Bagian dari masalah use case | 21 order masih "Siap diambil" di akhir periode; 18 di antaranya sudah lewat batas simpan 7 hari |

Efek hari dalam seminggu dan hari khusus ikut dimasukkan, tetapi karena jumlah order diacak dengan Poisson, efeknya tidak selalu terlihat jelas per hari. Contohnya, 17 Agustus tercatat 17 order, tidak jauh di bawah rata-rata, sedangkan 25 September tercatat 40 order (tertinggi). Ini wajar untuk data acak dan menjadi bahan yang baik untuk menguji apakah model forecast bisa membedakan pola dari kebetulan.

Median jeda di data lebih besar dari angka asumsi (1,5 jam dan 4 jam) karena pengambilan yang jatuh setelah pukul 21.00 digeser ke pagi berikutnya.

## 6. Pemeriksaan kebenaran data

`validasi_data.py` memeriksa 17 aturan bisnis, termasuk kuantitas sachet dan kesesuaian biaya tambahan. Seluruh aturan lulus pada data bersih. Data mentah sengaja memuat anomali untuk membuktikan deteksi kualitas data.

| No | Aturan |
|---|---|
| 1 | `no_order` unik |
| 2 | Berat 1–20 kg dan terisi |
| 3 | `jumlah_mesin` = berat / 8 dibulatkan ke atas |
| 4 | Layanan ada di katalog |
| 5 | Harga sesuai katalog |
| 6 | Total = mesin × harga + tambahan |
| 7 | Total lebih dari 0 |
| 8 | Tipe layanan sesuai paket |
| 9 | Metode bayar Tunai atau QRIS |
| 10 | Order masuk saat toko buka |
| 11 | Diambil saat toko buka |
| 12 | Waktu siap setelah waktu masuk |
| 13 | Waktu diambil tidak sebelum waktu siap |
| 14 | Status sesuai ada atau tidaknya waktu diambil |
| 15 | Diambil dalam batas simpan 7 hari |
| 16 | Jumlah sachet valid dan konsisten dengan pilihan beli |
| 17 | Biaya tambahan sesuai kuantitas sachet dan harga satuan |

## 7. Keterbatasan

- **Bukan data nyata.** Pola di data adalah cerminan asumsi tim. Hasil EDA dan forecast hanya menunjukkan bahwa metode dan aplikasinya bekerja, bukan kondisi bisnis yang sebenarnya.
- **Asumsi belum dikonfirmasi PIC.** Terutama jam buka, jumlah mesin, porsi segmen, dan perilaku pengambilan.
- **Tidak ada kapasitas mesin per jam.** Antrean hanya diacak 0–30 menit; program tidak mensimulasikan 6 mesin yang benar-benar terpakai bersamaan.
- **Tidak ada musim panjang.** Periode 120 hari tidak mencakup efek tahunan seperti libur akhir tahun atau Nyepi.
- **Akurasi forecast terbatas oleh asumsi.** Model forecast yang dilatih dengan data ini harus dilatih ulang dengan data asli setelah aplikasi dipakai.

Di dashboard dan laporan, data ini wajib diberi label **SINTETIS**.

## 8. Membuat ulang dan mengubah data

Dari folder `data-science`:

```powershell
python generate_transaksi.py   # 2490 order | 1365 pelanggan | 2026-07-30 s.d. 2026-11-26
python validasi_data.py        # SEMUA ATURAN TERPENUHI
python buat_tabel_asumsi.py    # ASUMSI_DATA.md ditulis: 42 parameter
python ekspor_excel.py         # opsional: data/data_sintetis_widi_laundry.xlsx
```

Kalau PIC memberi angka asli (misalnya jam buka atau jumlah mesin):

1. Ubah nilainya di `config.py`, dan ganti sumbernya di `SUMBER` dari "Asumsi tim" menjadi "Konfirmasi PIC".
2. Jalankan keempat perintah di atas.
3. Perbarui juga jawaban intent yang berkaitan di spreadsheet daftar intent, supaya data dan chatbot tetap sama.
4. Commit lewat Pull Request, bukan langsung ke `main`.

Jangan pernah mengedit file CSV secara manual. Semua perubahan harus lewat `config.py`, supaya data selalu bisa dibuat ulang persis sama dari kode.
