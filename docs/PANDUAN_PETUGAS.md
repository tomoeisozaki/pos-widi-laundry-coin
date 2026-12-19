# Panduan Petugas & Owner

Panduan ini dipakai kasir/petugas dan owner Widi Laundry Coin Gatsu untuk menjalankan aplikasi sehari-hari. Aplikasi terdiri dari web kasir, API backend, Asisten AI, dan dashboard Streamlit.

> Data contoh di dashboard Streamlit adalah **data sintetis**. Data transaksi asli hanya ada di database aplikasi (Supabase atau file JSON saat demo lokal).

## Sebelum mulai

1. Pastikan keempat layanan berjalan (lihat [README utama](../README.md)): backend `:3000`, AI service `:8000`, Streamlit `:8501`, frontend `:5173`.
2. Buka `http://localhost:5173`.
3. Login memakai akun Supabase yang sudah dibuat owner. Jika belum ada, buat satu user di Supabase Dashboard → **Authentication → Users → Add user**, lalu login dengan email dan password tersebut.
4. PIN owner default untuk demo adalah **`123456`** (6 digit angka). Nilai awal diambil dari `OWNER_PIN` di `backend/.env` bila valid 6 digit angka; setelah itu PIN tersimpan permanen di database. Ganti PIN ini sebelum dipakai di toko sungguhan.
5. Setiap login kasir wajib memilih identitas petugas (“Siapa kasir yang bertugas hari ini?”), termasuk bila karyawan hanya satu. Nama dan kode staf tampil di navbar dan tercatat pada nota serta struk 58 mm. Pilihan berlaku sampai logout; untuk pergantian shift, klik **Keluar** lalu login kembali sebagai petugas berikutnya.

## Peran

| Peran | Boleh melakukan |
|---|---|
| Kasir | Membuat order, mencetak atau mengirim nota, mengubah status cucian, mengonfirmasi pembayaran, dan bertanya tentang layanan lewat ikon Asisten AI. Menu Kasir, Status, dan Invoice. |
| Owner | Melihat laporan dan data pelanggan, mengelola tarif dan karyawan, serta membuka Asisten AI dari ikon robot. Menu Laporan, Pelanggan, dan Pengaturan. |

## A. Alur kasir: mencatat order baru

Buka menu **Kasir** (`/kasir`, judul “Order Baru”). Form dibagi menjadi enam langkah.

### 1. Data pelanggan

- Untuk pelanggan lama, ketik nama atau nomor WhatsApp di **Cari pelanggan lama**. Nama dan nomor terisi otomatis.
- Untuk pelanggan baru, isi nama dan nomor WhatsApp sesuai kebutuhan. Owner dapat mengelola segmen untuk keperluan analisis di menu **Pelanggan**.
- Centang **persetujuan penyimpanan nomor HP** hanya jika pelanggan setuju. Tanpa centang, nomor tidak disimpan dan tombol kirim WhatsApp tidak tersedia. Ini aturan privasi, bukan pilihan opsional.

### 2. Timbang cucian

- Masukkan berat di kolom **Berat cucian (kg)**, atau pakai tombol **− / +** (kelipatan 0,5 kg).
- Sistem otomatis menghitung jumlah mesin dengan aturan **maksimal 8 kg per mesin**.
- Sebelum memilih layanan, kotak timbang menampilkan perkiraan koin untuk setiap pilihan. Tepat 8 kg memakai satu mesin. Berat di atas 8 kg sampai 16 kg memakai dua mesin.
- Berat kosong, nol, atau negatif ditolak.
- Ringkasan di kanan menampilkan berat, jumlah mesin, jumlah koin, dan total.

Contoh pembagian mesin:

| Berat cucian | Jumlah mesin | Koin Cuci + Kering (2 koin/mesin) |
|---|---|---|
| Lebih dari 0 sampai 8 kg | 1 mesin | 2 koin |
| Lebih dari 8 sampai 16 kg | 2 mesin | 4 koin |
| Lebih dari 16 sampai 24 kg | 3 mesin | 6 koin |

Berat 9 kg selalu dihitung **2 mesin**, bukan 1 mesin.

### 3. Pilih layanan, bahan tambahan, dan mode pengerjaan

- **Layanan koin**: Cuci, Cuci + Kering, atau Kering.
- **Mode pengerjaan**:
  - **Self service** — pelanggan mengerjakan sendiri di mesin, tanpa biaya jasa.
  - **Jasa + Turunin** — petugas menangani cucian sesuai layanan yang dipilih. Tersedia untuk Cuci, Kering, atau Cuci + Kering dengan biaya bawaan **Rp5.000/mesin**.
  - **Jasa + Lipat** — petugas mencuci, mengeringkan, dan melipat, tambah **Rp10.000/mesin**.
- Pilih **Beli** pada sabun atau pelembut untuk mulai dari satu sachet. Ubah jumlahnya sesuai kebutuhan dengan harga bawaan **Rp2.000 per sachet**. Pilih **Bawa sendiri** untuk Rp0.

Tarif default yang dipakai aplikasi:

| Layanan | Harga per mesin |
|---|---|
| Cuci | Rp10.000 |
| Kering | Rp10.000 |
| Cuci + Kering | Rp20.000 |
| Cuci + Turunin | Rp15.000 |
| Kering + Turunin | Rp15.000 |
| Cuci + Kering + Turunin | Rp25.000 |
| Cuci + Kering + Lipat | Rp30.000 |

Contoh: 9 kg, Cuci + Kering + Turunin, tanpa sabun/pelembut → 2 mesin × Rp25.000 = **Rp50.000**.

### 4. Pilih metode bayar

Pilih **Tunai** atau **QRIS** setelah menerima pembayaran. Nota lama berstatus **Belum bayar** tetap dapat dilunasi melalui menu Status atau Invoice.

### 5. Simpan order

- **Simpan & cetak nota** menyimpan order lalu membuka nota dan langsung memunculkan dialog cetak.
- **Simpan tanpa cetak** menyimpan order tanpa mencetak.

Setelah tersimpan, aplikasi membuka halaman nota (`/invoice/<token>`). Nomor order berformat `WLG-YYYYMMDD-NNN`, misalnya `WLG-20261214-001`.

### 6. Cetak, bagikan, dan lacak nota

Di halaman nota:

- **Kirim ke WhatsApp** membuka draf nota elektronik berisi rincian pesanan, biaya, pembayaran, dan tautan lacak. Tombol ini hanya aktif jika pelanggan menyetujui penyimpanan nomor.
- **Unduh QR Lacak (PNG)** menyimpan gambar QR yang membuka nota publik. Kasir dapat melampirkannya ke draf nota di WhatsApp sebelum mengirim.
- **Cetak struk 58 mm** atau **Unduh PDF / Simpan Cetak** memakai dialog cetak browser.
- **QR lacak & Barcode** bisa dipindai pelanggan untuk membuka nota publik. Nota publik **tidak menampilkan nomor HP** pelanggan.
- Token nota bersifat rahasia; jangan membagikan tautan nota ke orang lain.

## B. Mengubah status cucian

Buka menu **Status** (`/status`, judul “Status Cucian”).

1. Gunakan tab **Semua aktif / Diterima / Dicuci / Dikeringkan / Dilipat / Siap diambil / Perlu perhatian / Sudah diambil**.
2. Cari order dengan kolom **“Cari no. nota atau pelanggan”**.
3. Klik tombol tahap berikutnya pada kartu order, misalnya **Mulai cuci → Lanjut keringkan → Lanjut lipat → Tandai siap diambil → Tandai sudah diambil**.
4. Setiap perubahan tercatat di **Riwayat** beserta waktu dan catatan.
5. Jika status **Siap diambil**, tombol **Kabar Siap Diambil via WA** muncul untuk mengirim pesan ke pelanggan.
6. Jika pembayaran masih **Belum bayar**, klik **Konfirmasi Pembayaran**, pilih Tunai/QRIS, lalu **Konfirmasi Lunas**.

Alur status mengikuti jenis layanan:

- Self service Cuci: `Diterima → Dicuci → Sudah diambil`
- Self service Kering: `Diterima → Dikeringkan → Sudah diambil`
- Self service Cuci + Kering: `Diterima → Dicuci → Dikeringkan → Sudah diambil`
- Cuci + Turunin mengikuti `Diterima → Dicuci → Siap diambil → Sudah diambil`.
- Kering + Turunin mengikuti `Diterima → Dikeringkan → Siap diambil → Sudah diambil`.
- Cuci + Kering + Turunin mengikuti `Diterima → Dicuci → Dikeringkan → Siap diambil → Sudah diambil`.
- Jasa Lipat: `Diterima → Dicuci → Dikeringkan → Dilipat → Siap diambil → Sudah diambil`

Order yang melewati estimasi selesai diberi label **Lewat estimasi** dan masuk tab **Perlu perhatian**. Segera cek dan hubungi pelanggan.

## C. Laporan dan dashboard

Buka menu **Laporan**.

- Pilih preset **Hari ini / 7 hari / 30 hari / Semua**, atau isi rentang tanggal sendiri.
- Ringkasan menampilkan jumlah order, pendapatan, layanan teratas, dan metode bayar.
- **Ekspor CSV** mengunduh `laporan-widi-laundry.csv` sesuai rentang. Rentang terbalik (tanggal awal > tanggal akhir) ditolak dengan pesan.
- Dashboard Streamlit tertanam di halaman yang sama. Apabila belum tersedia, aplikasi menampilkan peringatan dan tombol **Coba lagi**. Owner juga bisa membuka dashboard di tab baru.
- **Rangkuman Ulasan & Sentimen Pelanggan** menampilkan rekap ulasan yang dikirim pelanggan lewat tautan invoice publik (jumlah positif, negatif, dan belum dibalas) beserta perkiraan sentimen model sintetis. Owner dapat membalas atau mengubah balasan ulasan, dan balasan tersebut langsung tampil pada nota publik pelanggan.
- Dashboard Streamlit memakai **data sintetis** dan menampilkan banner peringatan. Jangan menganggap angka dashboard sebagai pembukuan toko.

Di dashboard Streamlit tersedia filter tanggal/layanan, tren order, layanan terlaris, serta forecast 7 hari (Linear Regression vs baseline rata-rata 7 hari) dengan nilai MAE. Baca [laporan analisis](LAPORAN_ANALISIS.md) untuk interpretasinya.

## D. Asisten AI

Klik **ikon robot di kanan bawah** untuk membuka Asisten Widi Laundry. Akses pertanyaan laporan di chat memerlukan role `owner` di `app_metadata` akun Supabase.

- Klik salah satu pertanyaan cepat: tarif, jam buka, kapasitas mesin, atau metode pembayaran.
- Atau ketik pertanyaan sendiri, misalnya “Kalau cucian 9 kg kena berapa mesin?”.
- Asisten hanya menjawab topik laundry (tarif, jam operasional, kapasitas, estimasi waktu, lokasi, metode bayar). Pertanyaan di luar topik akan ditolak dengan sopan.
- Label **Gemini** menandakan jawaban generatif, termasuk untuk sapaan dan ucapan terima kasih. **Basis pengetahuan lokal** menandakan jawaban dari AI service saat menolak pertanyaan di luar topik atau ketika jawaban Gemini tidak tersedia. **Fallback lokal** menandakan backend kasir menjawab karena tidak mendapat jawaban dari AI service. Kasir tetap bisa membuat order.
- Jawaban tarif mengikuti teks basis pengetahuan AI. Jika owner mengubah harga di Pengaturan, minta tim AI memperbarui `ai-service/dataset_intent.json` agar jawaban tidak berbeda dari katalog.

## E. Pengaturan (khusus owner)

Menu **Pengaturan** hanya muncul untuk akun owner. Akun kasir tidak melihat menu ini dan dialihkan ke halaman Kasir bila membuka URL-nya.

1. Login sebagai owner (metadata `role: owner` di Supabase, atau email yang mengandung kata `owner`).
2. Ubah harga layanan, harga sabun/pelembut, atau profil toko (nama, alamat, WhatsApp, syarat).
3. Klik **Simpan Tarif & Profil Toko**, lalu masukkan PIN owner 6 digit angka pada modal **Verifikasi PIN Owner** dan klik **Konfirmasi & Simpan**. Perubahan baru dikirim ke backend setelah PIN benar.
4. Untuk menambah karyawan, isi **Nama karyawan** dan **Role**, klik **Tambah Karyawan**, lalu masukkan PIN owner pada modal yang sama. Jika PIN salah atau belum 6 digit, perubahan ditolak dan modal tetap terbuka.
5. Untuk menghapus karyawan, klik **Hapus** pada baris karyawan, lalu masukkan PIN owner 6 digit angka. Karyawan terhapus permanen dari database.
6. PIN dapat diganti lewat endpoint admin `PUT /api/v1/settings/pin` (`{ oldPin, newPin }`); UI tidak menyediakan form ubah PIN.

Catatan:

- Perubahan tarif langsung dipakai untuk order berikutnya.
- Setelah login, menu Kasir berisi Kasir, Status, dan Invoice. Menu Owner berisi Laporan, Pelanggan, dan Pengaturan. Ikon robot tersedia untuk keduanya.
- Ganti PIN lewat endpoint `PUT /api/v1/settings/pin` atau `OWNER_PIN` di backend sebelum dipakai di toko sungguhan, dan jangan bagikan PIN.

## F. Jika ada masalah

| Gejala | Yang dicek |
|---|---|
| Halaman login gagal | Koneksi internet, `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` di `frontend/.env`, dan user Supabase sudah dibuat |
| Data order tidak muncul | Backend hidup di `:3000`, `VITE_API_URL` benar, cek `GET /api/v1/health` |
| Asisten selalu menampilkan “Fallback lokal” | Cek `/health` milik AI service dan pastikan backend memakai `AI_SERVICE_URL` dan `INTERNAL_AI_KEY` yang sesuai. |
| Dashboard di Laporan kosong | Streamlit hidup di `:8501`, jalankan dengan `--server.enableCORS false --server.enableXsrfProtection false` |
| Nota publik tidak bisa dibuka | Token salah/kedaluwarsa; buka ulang dari halaman Status atau nota kasir |
| Order ditolak saat disimpan | Berat kosong/0, atau nomor diisi tanpa persetujuan |

## G. Checklist penutup shift

- Semua order hari ini sudah tercatat dan notasinya tersimpan.
- Status cucian sudah diperbarui; order **Siap diambil** sudah dikabari.
- Pembayaran Tunai/QRIS sudah dikonfirmasi (tidak ada “Belum bayar” yang terlewat).
- Cucian yang melewati batas simpan 7 hari sudah ditindaklanjuti.
- Laporan harian sudah dicek dan CSV diunduh bila diperlukan.
