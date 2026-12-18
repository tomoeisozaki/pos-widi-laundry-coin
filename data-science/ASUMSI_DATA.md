# Asumsi Data Sintetis Widi Laundry Coin Gatsu

Data transaksi dibuat oleh tim (SINTETIS), bukan data asli UMKM. Tabel ini dibuat otomatis dari `config.py`.

## Fakta bisnis

| Kode | Nilai | Sumber | Alasan |
|---|---|---|---|
| `KATALOG` | Cuci: 10000; Kering: 10000; Cuci + Kering: 20000; Cuci + Kering + Turunin: 25000; Cuci + Kering + Lipat: 30000; Cuci + Turunin: 15000; Kering + Turunin: 15000 | Use Case + PR #18 | Lima tarif awal dan dua kombinasi Turunin yang disepakati tim. |
| `KAPASITAS_MESIN_KG` | 8 | Use Case | Proses bisnis: timbang maksimal 8 kg per mesin |
| `PAKET_JASA_PETUGAS` | Cuci + Kering + Turunin, Cuci + Kering + Lipat, Cuci + Turunin, Kering + Turunin | Asumsi Tim | Turunin/Lipat dikerjakan oleh petugas: biaya jasa termasuk harga paket |
| `KOIN_PER_MESIN` | Cuci: 1; Kering: 1; Cuci + Kering: 2; Cuci + Kering + Turunin: 2; Cuci + Kering + Lipat: 2; Cuci + Turunin: 1; Kering + Turunin: 1 | Asumsi Tim | 1 koin = 1 siklus mesin (cuci atau kering) |
| `NILAI_KOIN` | 10000 | Asumsi Tim | Harga 1 siklus = Rp 10.000 sesuai katalog Cuci/Kering |
| `HARGA_SABUN` | 2000 | Asumsi Tim | Rp per sachet sesuai aturan kasir PR #18 |
| `HARGA_PELEMBUT` | 2000 | Asumsi Tim | Rp per sachet sesuai aturan kasir PR #18 |
| `JAM_BUKA` | 7 | Asumsi Tim | Intent jam_operasional |
| `JAM_TUTUP` | 21 | Asumsi Tim | Intent jam_operasional |
| `HARI_TUTUP` | 2026-03-19 | Asumsi Tim | Intent jam_operasional : tutup saat hari raya Nyepi |
| `METODE_BAYAR` | Tunai, QRIS | Asumsi Tim | Intent metode_bayar |
| `JUMLAH_MESIN_CUCI` | 6 | Asumsi Tim | Intent ketersediaan_mesin |
| `JUMLAH_MESIN_PENGERING` | 6 | Asumsi Tim | Intent ketersediaan_mesin |
| `BATAS_SIMPAN_HARI` | 7 | Asumsi Tim | Intent batas_penyimpanan |
| `STATUS_URUT` | Diterima, Dicuci, Dikeringkan, Dilipat, Siap diambil, Sudah diambil | Project Plan | Alur status cucian di Project Plan |

## Asumsi generator

| Kode | Nilai | Sumber | Alasan |
|---|---|---|---|
| `SEED` | 2026 | Asumsi Tim | Agar hasil generate data transaksi bisa direproduksi |
| `TANGGAL_MULAI` | 2026-07-30 | Asumsi Tim | 120 hari mulai dari 30 Juli 2026 berakhir 26 November 2026 |
| `JUMLAH_HARI` | 120 | Project Plan | Dataset transaksi sintesis untuk 120 hari |
| `RATA2_ORDER_AWAL` | 18 | Asumsi Tim | Laundry koin kecil; tidak ada data asli |
| `RATA2_ORDER_AKHIR` | 22 | Asumsi Tim | Sedikit tren naik agar forcast dataset punya pola |
| `FAKTOR_HARI` | 0: 0.95; 1: 0.9; 2: 0.95; 3: 1; 4: 1.05; 5: 1.2; 6: 1.25 | Asumsi Tim | Ibu rumah tangga dan Anak kos mencuci di akhir pekan |
| `HARI_KHUSUS` | 2026-08-17: 0.7; 2026-09-25: 1.3 | Asumsi Tim | 17 Agustus lebih sepi; long weekend lebih ramai |
| `BOBOT_JAM` | 7: 4; 8: 9; 9: 10; 10: 8; 11: 6; 12: 5; 13: 5; 14: 5; 15: 6; 16: 8; 17: 9; 18: 8; 19: 5 | Asumsi Tim | Puncak jam besuk pagi dan pulang kerja; order terakhir 19.xx |
| `PORSI_SEGMEN` | Keluarga pasien: 0.5; Ibu rumah tangga: 0.25; Anak kos: 0.25 | Use Case + Asumsi Tim | Keluarga pasien disebut pelanggan utama |
| `BERAT_SEGMEN` | Keluarga pasien: 5, 1.5; Ibu rumah tangga: 9, 3; Anak kos: 4.5, 1.2 | Asumsi Tim | Cucian satu keluarga lebih banyak dari Anak kos |
| `BERAT_MIN` | 1 | Asumsi Tim | Batas bawah wajar satu order |
| `BERAT_MAX` | 20 | Asumsi Tim | Batas atas wajar satu order (3 mesin) |
| `PELUANG_PELANGGAN_LAMA` | Keluarga pasien: 0.25; Ibu rumah tangga: 0.65; Anak kos: 0.7 | Asumsi Tim | Keluarga pasien hanya singgah selama rawat inap |
| `PORSI_LAYANAN` | Cuci + Kering: 0.45; Cuci + Kering + Lipat: 0.2; Cuci + Kering + Turunin: 0.15; Cuci: 0.1; Kering: 0.1 | Asumsi Tim | Lima paket simulasi historis sebelum perluasan katalog pada PR #18 |
| `PELUANG_BELI_SABUN` | 0.4 | Asumsi Tim | Sebagian pelanggan membawa sabun sendiri |
| `PELUANG_BELI_PELEMBUT` | 0.3 | Asumsi Tim | Pelembut lebih jarang dibeli dari sabun |
| `PORSI_METODE_BAYAR` | Tunai: 0.6; QRIS: 0.4 | Asumsi Tim | Tunai masih dominan di usaha kecil |
| `PELUANG_SETUJU_KONTAK` | jasa_petugas: 0.6; self_service: 0.15 | Use Case + Asumsi Tim | Nomor diberikan sukarela; lebih sering pada order titipan |
| `JEDA_DENGAN_KONTAK` | median_jam: 1.5; telat_24jam: 0.02; tidak_diambil: 0.005 | Use Case + Asumsi Tim | Pelanggan yang dikabari mengambil lebih cepat |
| `JEDA_TANPA_KONTAK` | median_jam: 4; telat_24jam: 0.1; tidak_diambil: 0.04 | Use Case + Asumsi Tim | Tanpa kabar, cucian lebih sering terlambat/ditinggal (masalah utama use case) |
| `JEDA_SELF_SERVICE_MAKS_MENIT` | 15 | Asumsi Tim | Pelanggan self-service menunggu di tempat |
| `DURASI_CUCI` | 35, 5 | Asumsi Tim | Total proses mendekati estimasi +-2 jam (use case) |
| `DURASI_KERING` | 45, 7 | Asumsi Tim | Total proses mendekati estimasi +-2 jam (use case) |
| `ANTRIAN_MAKS_MENIT` | 30 | Asumsi Tim | Tunggu mesin kosong pada jam ramai |
| `TAMBAHAN_TURUNIN_MENIT` | 10 | Asumsi Tim | Waktu petugas memindahkan cucian |
| `TAMBAHAN_LIPAT_MENIT` | 30 | Asumsi Tim | Waktu petugas melipat |
| `PROPORSI_DATA_KOTOR` | 0.01 | Asumsi Tim | Bahan latihan data wrangling, di file terpisah |
