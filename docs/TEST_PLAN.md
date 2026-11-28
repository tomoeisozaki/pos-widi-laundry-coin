# Rencana & Hasil Uji

| ID | Fitur | Skenario | Hasil yang diharapkan | PJ | Tanggal | Penguji | Hasil | Bukti |
|---|---|---|---|---|---|---|---|---|
| T01 | Order & kalkulasi | 9 kg Cuci + Kering + jasa petugas; ulangi berat kosong/0 | 2 mesin, total Rp50.000; berat kosong/0 ditolak | FEBE | | | | |
| T02 | Pelanggan & persetujuan | Simpan nomor tanpa/dengan centang; pilih pelanggan lama | Tanpa persetujuan ditolak; dengan persetujuan tersimpan; data terisi otomatis | FEBE | | | | |
| T03 | Status cucian | Ubah status tiap tahap s.d. Sudah diambil | Status & waktu tercatat di riwayat | FEBE | | | | |
| T04 | Pembayaran & invoice | Konfirmasi QRIS; buka invoice; token salah | Lunas; invoice tanpa nomor kontak, barcode nomor order; token salah ditolak | FEBE | | | | |
| T05 | WhatsApp | Tombol WA pada order Siap diambil | WA terbuka dengan pesan berisi nomor order & status | FEBE | | | | |
| T06 | Laporan & CSV | Filter tanggal, ekspor CSV, rentang terbalik | Ringkasan sesuai; CSV terunduh; rentang invalid ada pesan | FEBE/DS | | | | |
| T07 | Pengaturan | Ubah harga & tambah karyawan, PIN benar/salah | Tersimpan & dipakai order berikutnya; PIN salah ditolak | FEBE | | | | |
| T08 | Asisten AI | Tanya tarif/jam buka; 10 pertanyaan luar topik; matikan AI | Intent benar; luar topik ditolak sopan; order tetap jalan | AI | | | | |
| T09 | Dashboard & forecast | Upload CSV kolom kurang; jalankan evaluasi | Pesan kolom kurang; MAE model & baseline tampil | DS | | | | |
| T10 | Uji pengguna PIC | Petugas coba alur order → WA | Selesai tanpa hitung manual; feedback PIC tercatat | Semua | | | | |

Bug dicatat sebagai GitHub Issue (label `bug`), tulis ID uji di judul, uji ulang setelah fix.
