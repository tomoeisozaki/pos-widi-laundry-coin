# Daftar Intent Asisten Widi Laundry Coin Gatsu

Dibuat otomatis dari spreadsheet oleh `konversi_intent.py` pada 2026-12-12. Jangan diedit langsung: ubah spreadsheet, lalu jalankan ulang skripnya.

Sumber utama: [Daftar Intent Asisten Widi Laundry Coin Gatsu (Google Sheets)](https://docs.google.com/spreadsheets/d/1NcmFrwfkCObfsNV2P3mGw-Uks8ZCcsSOAJjdBrr84fw/edit)

Aturan kasir terkini untuk tarif, pilihan jasa Turunin, bahan tambahan, dan status cucian dicatat di [Panduan Petugas](PANDUAN_PETUGAS.md#3-pilih-layanan-bahan-tambahan-dan-mode-pengerjaan). AI service dan validator DS menggunakan jawaban efektif yang dimuat oleh `ai-service/knowledge.py` dari `dataset_intent.json` untuk topik tersebut.

Total 21 intent. Status `asumsi_tim` = jawaban belum dikonfirmasi PIC.

**Aturan untuk AI Service:** intent dengan `perlu_konfirmasi = ya` tidak boleh dijawab sebagai kepastian ke pelanggan. Tambahkan kalimat seperti "mohon dipastikan ke petugas", atau alihkan ke petugas, sampai jawabannya dikonfirmasi PIC.

| No | Intent | Kelompok | Status | Perlu konfirmasi | Tipe jawaban | Maksud pertanyaan | Bahan jawaban | Bagian asumsi |
|---|---|---|---|---|---|---|---|---|
| 1 | `harga_layanan` | Inti | use_case | tidak | statis | Harga paket per mesin | Cuci Rp10.000, Kering Rp10.000, Cuci + Kering Rp20.000, + Turunin Rp25.000, + Lipat Rp30.000 per mesin |  |
| 2 | `perkiraan_tagihan` | Inti | use_case | tidak | dihitung | Total bayar untuk berat/jumlah mesin tertentu | Jumlah mesin = berat/8 dibulatkan ke atas, dikali harga paket |  |
| 3 | `kapasitas_mesin` | Inti | use_case | tidak | dihitung | Batas berat, muat atau tidak, butuh berapa mesin | Maksimal 8 kg per mesin; cucian ditimbang dulu |  |
| 4 | `jenis_layanan` | Inti | use_case+asumsi_tim | ya | statis | Self-service vs jasa petugas, arti paket, bisa titip | Self-service = pakai mesin sendiri; jasa petugas = dititip dan dikerjakan petugas. Turunin = petugas memindahkan cucian dari mesin cuci ke pengering. Biaya jasa sudah termasuk harga paket. | Arti Turunin ( petugas memindahkan cucian dari mesin cuci ke pengering) dan biaya jasa sudah termasuk harga paket |
| 5 | `estimasi_selesai` | Inti | use_case | tidak | statis | Lama proses, kapan kira-kira bisa diambil | Perkiraan sekitar 2 jam, tergantung antrean dan paket |  |
| 6 | `status_pesanan` | Inti | use_case | tidak | backend | Posisi cucian tertentu, sudah siap atau belum | Status: Diterima, Dicuci, Dikeringkan, Siap diambil, Sudah diambil |  |
| 7 | `persetujuan_kontak` | Inti | use_case | tidak | statis | Dikabari atau tidak, untuk apa nomor disimpan, boleh tidak memberi nomor | Nomor disimpan hanya jika setuju; dipakai untuk kabar siap diambil via WhatsApp; tanpa nomor tetap bisa cek dengan nomor order |  |
| 8 | `bahan_tambahan` | Pendukung | use_case+asumsi_tim | ya | statis | Sabun, pelembut, boleh bawa sendiri | Sabun Rp2.000 dan pelembut Rp2.000 per mesin; pelanggan boleh membawa sendiri. | Harga sabun dan pelembut Rp. 2.000 per mesin; pelanggan boleh membawa sendiri |
| 9 | `bukti_transaksi` | Pendukung | use_case | tidak | statis | Struk, invoice, nomor order, barcode | Invoice digital berisi nomor order dan barcode, dikirim via WhatsApp bila setuju |  |
| 10 | `lokasi_toko` | Pendukung | use_case | tidak | statis | Alamat dan patokan toko | Jl. Gatot Subroto, Denpasar Utara, di depan RS Puri Bunda |  |
| 11 | `alihkan_petugas` | Pengaman | use_case | tidak | eskalasi | Masalah yang harus ditangani manusia | Minta maaf, minta nomor order dan detail, teruskan ke petugas/owner |  |
| 12 | `luar_layanan` | Pengaman | use_case | tidak | tolak | Di luar layanan laundry ini | Maaf, hanya bisa membantu seputar layanan Widi Laundry |  |
| 13 | `jam_operasional` | Pendukung | asumsi_tim | ya | statis | Jam buka-tutup dan hari libur | Buka setiap hari pukul 07.00-21.00 WITA; tutup saat Hari Raya Nyepi. |  |
| 14 | `metode_pembayaran` | Pendukung | asumsi_tim | ya | statis | Cara bayar yang diterima | Tunai dan QRIS; pembayaran dilakukan di kasir sebelum cucian diproses. |  |
| 15 | `promo_potongan` | Pendukung | asumsi_tim | ya | statis | Promo, diskon, member, harga langganan | Saat ini belum ada promo atau harga langganan; semua harga sesuai katalog. |  |
| 16 | `cara_pakai_mesin` | Pendukung | asumsi_tim | ya | statis | Langkah memakai mesin koin, tempat menukar koin | Masukkan cucian, tutup pintu, pilih program, lalu masukkan koin. Koin ditukar di kasir; 1 koin Rp10.000 untuk 1 siklus cuci atau kering. |  |
| 17 | `ketersediaan_mesin` | Pendukung | asumsi_tim | ya | statis | Jumlah mesin, ada mesin kosong atau tidak | Tersedia 6 mesin cuci dan 6 mesin pengering; untuk antrean saat ini, tanyakan ke petugas. |  |
| 18 | `batas_penyimpanan` | Pendukung | asumsi_tim | ya | statis | Berapa lama cucian disimpan bila belum diambil | Cucian disimpan maksimal 7 hari sejak status Siap diambil; pelanggan yang setuju dihubungi diingatkan lewat WhatsApp. |  |
| 19 | `pengambilan_diwakilkan` | Pendukung | asumsi_tim | ya | statis | Boleh diambil orang lain dan syaratnya | Boleh diwakilkan dengan menunjukkan nomor order atau invoice. |  |
| 20 | `layanan_lain` | Pendukung | asumsi_tim | ya | statis | Layanan di luar 5 paket: setrika, antar jemput, sepatu, karpet, kiloan | Saat ini belum tersedia setrika, antar jemput, cuci sepatu/karpet, atau kiloan; layanan hanya 5 paket di katalog. |  |
| 21 | `pembatalan_pesanan` | Pendukung | asumsi_tim | ya | statis | Batal setelah bayar, pengembalian uang | Bisa dibatalkan dan uang dikembalikan penuh selama mesin belum berjalan; setelah proses dimulai tidak bisa dibatalkan. |  |
