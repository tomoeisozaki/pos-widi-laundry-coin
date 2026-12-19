# Guideline Penggunaan POS Widi Laundry Coin Gatsu

Dokumen ini menjelaskan cara memakai fitur utama aplikasi, mulai dari membuka aplikasi sampai mendapatkan hasilnya. Hasil yang dimaksud adalah order tersimpan dengan total yang dihitung otomatis, nota digital untuk pelanggan, status cucian terbaru, jawaban Asisten AI, dan laporan untuk owner. Aturan tarif dan alur status yang lebih rinci ada di [Panduan Petugas & Owner](PANDUAN_PETUGAS.md).

> Screenshot diambil dari aplikasi produksi pada 19 Desember 2026 menggunakan data uji fiktif. Email akun owner sudah disamarkan.

## Ringkasan alur

| Langkah | Pengguna | Menu | Hasil |
|---|---|---|---|
| 1 | Kasir | Login | Masuk dan tercatat sebagai petugas yang bertugas |
| 2 | Kasir | Kasir | Order tersimpan; jumlah mesin, koin, total, dan estimasi selesai dihitung otomatis |
| 3 | Kasir | Invoice | Nota digital, struk 58 mm, QR lacak, dan draf WhatsApp |
| 4 | Pelanggan | Tautan nota | Nota dan status cucian tanpa nomor HP, serta formulir ulasan |
| 5 | Kasir | Status | Status cucian dan riwayat perubahannya, kabar siap diambil, dan pelunasan |
| 6 | Kasir/Owner | Ikon robot | Jawaban seputar layanan laundry; pertanyaan di luar topik ditolak |
| 7 | Owner | Laporan | Ringkasan pendapatan, file CSV, ulasan dan sentimen pelanggan, dashboard, dan forecast |
| 8 | Owner | Pengaturan | Tarif dan data karyawan baru, disimpan setelah PIN owner diverifikasi |

## Sebelum mulai

- Buka **https://widi-laundry-coin.vercel.app** di browser laptop atau ponsel. Aplikasi tidak perlu diinstal.
- Akun demo kasir dan owner ada di **Project Brief bagian 7 (Akun demo)**. Akun tidak ditulis di dokumen ini karena repositori dapat dibaca orang lain.
- Server berjalan di free tier, sehingga permintaan pertama setelah lama tidak dipakai bisa memakan waktu beberapa puluh detik. Jika muncul pesan gagal memuat, tunggu sebentar lalu klik **Muat Ulang** atau **Coba Muat Ulang**.

## 1. Login dan pilih petugas (kasir)

1. Isi email dan kata sandi akun kasir, lalu klik **Masuk ke Dashboard**.
2. Pada jendela **Siapa kasir yang bertugas hari ini?**, pilih nama petugas yang sedang bertugas.
3. Nama dan kode staf muncul di navbar, misalnya `Kasir: Admin 1 (STF-07)`, dan dicetak di setiap nota. Saat ganti shift, klik **Keluar**, lalu login lagi dan pilih petugas berikutnya.

![Halaman login](guideline/k1_login.jpg)

![Memilih petugas yang bertugas](guideline/k2_pilih_petugas.jpg)

**Hasil:** menu kasir (**Kasir**, **Status**, **Invoice**) terbuka atas nama petugas yang dipilih.

## 2. Mencatat order baru (menu Kasir)

1. **Data pelanggan.** Untuk pelanggan lama, ketik nama atau nomor HP di **Cari pelanggan lama (nama / no. HP)**. Untuk pelanggan baru, isi **No. WhatsApp** dan **Nama pelanggan**. Centang **Pelanggan menyetujui penyimpanan nomor HP...** hanya jika pelanggan setuju. Tanpa centang, nomor tidak disimpan dan tombol WhatsApp tidak aktif.
2. **Timbang cucian.** Isi **Berat cucian (kg)** atau gunakan tombol **−** dan **+**. Kotak **Kalkulasi mesin otomatis** langsung menampilkan jumlah mesin (maksimal 8 kg per mesin) dan jumlah koin.
3. **Pilih layanan.** Pilih **Layanan koin** (Cuci, Cuci + Kering, atau Kering) dan **Mode pengerjaan** (Self service, Jasa + Turunin, atau Jasa + Lipat). Untuk sabun dan pelembut, pilih jumlah sachet yang dibeli atau **Bawa sendiri (Rp 0)**.
4. **Pilih metode bayar**, yaitu **Tunai** atau **QRIS**, di panel ringkasan sebelah kanan.
5. Klik **Simpan & cetak struk**, atau **Simpan transaksi** jika tidak perlu mencetak.

![Form order terisi: 9 kg menjadi 2 mesin](guideline/k4_order_terisi.jpg)

**Hasil:** contoh order 9 kg **Cuci + Kering** dengan **Jasa + Turunin** dihitung menjadi **2 mesin (4 koin)** dengan total **Rp50.000**, lengkap dengan estimasi selesai. Setelah disimpan, order mendapat nomor unik `WLG-YYYYMMDD-NNN` dan halaman nota langsung terbuka. Berat kosong atau 0 ditolak dengan pesan.

## 3. Nota, struk, dan WhatsApp (halaman nota)

Setelah order disimpan, halaman **Nota tersimpan** menampilkan nota resmi beserta panel **Bagikan nota**:

- **Kirim ke WhatsApp** membuka WhatsApp dengan draf nota yang sudah terisi, berisi rincian, total, status bayar, dan tautan lacak. Petugas tinggal menekan kirim. Jika pelanggan tidak setuju nomornya disimpan, tombol berubah menjadi **No. WA tidak disimpan (tanpa persetujuan)**.
- **Unduh QR Lacak (PNG)** menyimpan QR yang membuka nota publik.
- **Cetak struk 58 mm** dan **Unduh PDF / Simpan Cetak** membuka dialog cetak browser.
- **Pratinjau pesan WhatsApp** memperlihatkan isi pesan sebelum dikirim.

![Nota kasir dan panel Bagikan nota](guideline/i2_nota_kasir.jpg)

Nota lama dapat dibuka kembali dari menu **Invoice** (**Riwayat Invoice**). Gunakan kolom pencarian dan filter untuk menemukan nota tertentu.

![Riwayat Invoice](guideline/i1_invoice.jpg)

**Hasil:** pelanggan menerima nota digital lewat WhatsApp, struk cetak, atau QR.

## 4. Nota publik (pelanggan)

Pelanggan membuka tautan dari WhatsApp atau memindai QR/barcode di nota. Mereka tidak perlu login.

1. Halaman **Nota Transaksi & Status Cucian** menampilkan rincian layanan, total, status bayar, dan status cucian terbaru. Nomor HP pelanggan tidak ditampilkan.
2. Di bagian **Ulasan Pelanggan**, pelanggan bisa menulis ulasan lalu klik **Kirim Ulasan**.

![Nota publik untuk pelanggan](guideline/p1_nota_publik.jpg)

**Hasil:** pelanggan dapat memantau cucian sendiri tanpa menghubungi petugas, dan ulasannya masuk ke menu Laporan owner.

## 5. Mengubah status cucian (menu Status)

1. Pilih tab **Semua aktif**, **Diterima**, **Dicuci**, **Dikeringkan**, **Dilipat**, **Siap diambil**, **Perlu perhatian**, atau **Sudah diambil**. Cari order lewat kolom **Cari no. nota atau pelanggan**.
2. Klik tombol tahap berikutnya pada kartu order: **Mulai cuci**, **Mulai pengeringan**, **Lanjut lipat**, **Tandai siap diambil**, lalu **Tandai sudah diambil**. Tahap yang muncul menyesuaikan layanan yang dipilih.
3. Saat status **Siap diambil**, klik **Kabar Siap Diambil via WA** untuk mengirim kabar ke pelanggan.
4. Jika order masih **Belum bayar**, klik **Konfirmasi Pembayaran**, pilih Tunai atau QRIS, lalu klik **Konfirmasi Lunas**.
5. Klik **Riwayat** untuk melihat setiap perubahan status beserta waktunya. Order yang melewati estimasi selesai diberi label **Lewat estimasi** dan masuk tab **Perlu perhatian**.

![Tab Sudah diambil](guideline/s2_sudah_diambil.jpg)

![Riwayat status order](guideline/s3_riwayat.jpg)

**Hasil:** status di nota publik pelanggan ikut diperbarui, dan setiap perubahan tercatat beserta waktunya.

## 6. Asisten AI (ikon robot)

1. Klik **ikon robot di kanan bawah** untuk membuka Asisten Widi Laundry.
2. Pilih salah satu pertanyaan cepat, atau ketik pertanyaan di kolom **Tulis pertanyaan**, lalu tekan Enter.
3. Asisten menjawab topik laundry seperti tarif, jam buka, kapasitas mesin, dan metode bayar. Pertanyaan di luar topik, misalnya "Siapa presiden Amerika sekarang?", ditolak dengan sopan. Label di bawah jawaban menunjukkan sumbernya: **Gemini**, **Basis pengetahuan lokal**, atau **Fallback lokal**.

![Asisten AI menolak pertanyaan di luar topik](guideline/a3_luar_topik.jpg)

**Hasil:** petugas mendapat jawaban yang konsisten tanpa perlu menghafal semua aturan. Pembuatan order tetap bisa dilakukan meskipun layanan AI sedang tidak tersedia.

## 7. Laporan dan dashboard (owner)

Login dengan akun owner, lalu buka menu **Laporan**.

1. Pilih periode **Hari ini**, **7 hari**, **Bulan ini**, atau **Semua**, atau isi rentang tanggal sendiri.
2. Halaman menampilkan kartu total pendapatan, total transaksi, berat cucian, dan rata-rata transaksi, serta grafik pendapatan harian, layanan terlaris, dan metode pembayaran.
3. Klik **Export CSV** untuk mengunduh data sesuai periode. Rentang tanggal yang terbalik ditolak dengan pesan.

![Laporan owner](guideline/o1_laporan.jpg)

4. Di bagian **Rangkuman Ulasan & Sentimen Pelanggan**, owner dapat melihat jumlah ulasan positif dan negatif, lalu membalas ulasan. Balasan langsung tampil di nota publik pelanggan.

![Rangkuman ulasan dan sentimen](guideline/o2_ulasan.jpg)

5. Gulir ke bawah untuk membuka dashboard Streamlit, yang memuat filter, tren order, dan forecast 7 hari. Jika dashboard belum siap, klik **Coba lagi** atau **Buka di tab baru**. Angka di dashboard berasal dari **data sintetis**, bukan pembukuan toko.

![Dashboard Streamlit di menu Laporan](guideline/o3_dashboard.jpg)

**Hasil:** owner melihat ringkasan penjualan tanpa merekap manual dan dapat mengunduh CSV untuk pembukuan.

## 8. Pengaturan tarif dan karyawan (owner)

1. Buka menu **Pengaturan**.
2. Ubah tarif layanan, harga sabun/pelembut, atau profil toko, lalu klik **Simpan Tarif & Profil Toko**.
3. Untuk menambah karyawan, klik **+ Tambah Karyawan**. Untuk menghapus karyawan, klik **Hapus** pada baris karyawan tersebut.
4. Isi PIN owner 6 digit pada jendela **Verifikasi PIN Owner**, lalu klik **Konfirmasi & Simpan**. Jika PIN salah atau belum 6 digit, perubahan ditolak dan jendela tetap terbuka.

![Halaman Pengaturan](guideline/o4_pengaturan.jpg)

![Verifikasi PIN Owner](guideline/o5_pin.jpg)

**Hasil:** tarif baru langsung berlaku untuk order berikutnya, dan karyawan baru muncul di daftar pilihan petugas saat kasir login.

## Jika ada kendala

| Gejala | Yang dilakukan |
|---|---|
| Muncul "Sesi tidak valid atau telah berakhir" | Klik **Keluar**, lalu login kembali |
| "Gagal memuat daftar karyawan" saat memilih petugas | Tunggu beberapa detik karena server sedang aktif kembali, lalu klik **Coba Muat Ulang** |
| Order ditolak saat disimpan | Pastikan berat lebih dari 0 dan mode pengerjaan sudah dipilih |
| Tombol WhatsApp tidak aktif | Pelanggan belum menyetujui penyimpanan nomor HP |
| Dashboard di Laporan kosong | Klik **Coba lagi** atau **Buka di tab baru** |
