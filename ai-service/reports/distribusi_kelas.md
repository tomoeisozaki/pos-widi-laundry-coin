# Distribusi kelas dataset intent

Dibuat otomatis oleh `scripts/cek_keseimbangan.py`. Jangan diedit manual.

Aturan: rasio kelas terbesar:terkecil <= 1.5 dianggap seimbang; suara pelanggan/petugas < 30% dalam satu intent dianggap timpang.

## Dataset lengkap (`data/dataset_intent.csv`)

**1060 baris, 21 intent.** Terbesar `luar_layanan` (60), terkecil `harga_layanan` (50), **rasio 1.20** (batas 1.5). Suara keseluruhan: pelanggan 60%, petugas 40%. Penulis: `draf_ai_direview` 1018, `putu` 42.

| intent | jumlah | % | pelanggan | petugas | % pelanggan |
|---|---:|---:|---:|---:|---:|
| `harga_layanan` | 50 | 4.7% | 30 | 20 | 60% |
| `perkiraan_tagihan` | 50 | 4.7% | 30 | 20 | 60% |
| `kapasitas_mesin` | 50 | 4.7% | 30 | 20 | 60% |
| `jenis_layanan` | 50 | 4.7% | 30 | 20 | 60% |
| `estimasi_selesai` | 50 | 4.7% | 30 | 20 | 60% |
| `status_pesanan` | 50 | 4.7% | 30 | 20 | 60% |
| `persetujuan_kontak` | 50 | 4.7% | 30 | 20 | 60% |
| `bahan_tambahan` | 50 | 4.7% | 30 | 20 | 60% |
| `bukti_transaksi` | 50 | 4.7% | 30 | 20 | 60% |
| `lokasi_toko` | 50 | 4.7% | 30 | 20 | 60% |
| `alihkan_petugas` | 50 | 4.7% | 30 | 20 | 60% |
| `luar_layanan` | 60 | 5.7% | 36 | 24 | 60% |
| `jam_operasional` | 50 | 4.7% | 30 | 20 | 60% |
| `metode_pembayaran` | 50 | 4.7% | 30 | 20 | 60% |
| `promo_potongan` | 50 | 4.7% | 30 | 20 | 60% |
| `cara_pakai_mesin` | 50 | 4.7% | 30 | 20 | 60% |
| `ketersediaan_mesin` | 50 | 4.7% | 30 | 20 | 60% |
| `batas_penyimpanan` | 50 | 4.7% | 30 | 20 | 60% |
| `pengambilan_diwakilkan` | 50 | 4.7% | 30 | 20 | 60% |
| `layanan_lain` | 50 | 4.7% | 30 | 20 | 60% |
| `pembatalan_pesanan` | 50 | 4.7% | 30 | 20 | 60% |

### Sebelum dan sesudah penanganan

Tidak ada masalah keseimbangan, jadi **tidak ada penanganan**: distribusi sesudah = sebelum (tabel di atas). Tidak memakai oversampling/duplikasi.

## Train (`data/train.csv`)

**848 baris, 21 intent.** Terbesar `luar_layanan` (48), terkecil `harga_layanan` (40), **rasio 1.20** (batas 1.5). Suara keseluruhan: pelanggan 60%, petugas 40%. Penulis: `draf_ai_direview` 815, `putu` 33.

| intent | jumlah | % | pelanggan | petugas | % pelanggan |
|---|---:|---:|---:|---:|---:|
| `harga_layanan` | 40 | 4.7% | 24 | 16 | 60% |
| `perkiraan_tagihan` | 40 | 4.7% | 24 | 16 | 60% |
| `kapasitas_mesin` | 40 | 4.7% | 24 | 16 | 60% |
| `jenis_layanan` | 40 | 4.7% | 24 | 16 | 60% |
| `estimasi_selesai` | 40 | 4.7% | 24 | 16 | 60% |
| `status_pesanan` | 40 | 4.7% | 24 | 16 | 60% |
| `persetujuan_kontak` | 40 | 4.7% | 24 | 16 | 60% |
| `bahan_tambahan` | 40 | 4.7% | 24 | 16 | 60% |
| `bukti_transaksi` | 40 | 4.7% | 24 | 16 | 60% |
| `lokasi_toko` | 40 | 4.7% | 24 | 16 | 60% |
| `alihkan_petugas` | 40 | 4.7% | 24 | 16 | 60% |
| `luar_layanan` | 48 | 5.7% | 29 | 19 | 60% |
| `jam_operasional` | 40 | 4.7% | 24 | 16 | 60% |
| `metode_pembayaran` | 40 | 4.7% | 24 | 16 | 60% |
| `promo_potongan` | 40 | 4.7% | 24 | 16 | 60% |
| `cara_pakai_mesin` | 40 | 4.7% | 24 | 16 | 60% |
| `ketersediaan_mesin` | 40 | 4.7% | 24 | 16 | 60% |
| `batas_penyimpanan` | 40 | 4.7% | 24 | 16 | 60% |
| `pengambilan_diwakilkan` | 40 | 4.7% | 24 | 16 | 60% |
| `layanan_lain` | 40 | 4.7% | 24 | 16 | 60% |
| `pembatalan_pesanan` | 40 | 4.7% | 24 | 16 | 60% |

## Test (`data/test.csv`)

**212 baris, 21 intent.** Terbesar `luar_layanan` (12), terkecil `harga_layanan` (10), **rasio 1.20** (batas 1.5). Suara keseluruhan: pelanggan 60%, petugas 40%. Penulis: `draf_ai_direview` 203, `putu` 9.

| intent | jumlah | % | pelanggan | petugas | % pelanggan |
|---|---:|---:|---:|---:|---:|
| `harga_layanan` | 10 | 4.7% | 6 | 4 | 60% |
| `perkiraan_tagihan` | 10 | 4.7% | 6 | 4 | 60% |
| `kapasitas_mesin` | 10 | 4.7% | 6 | 4 | 60% |
| `jenis_layanan` | 10 | 4.7% | 6 | 4 | 60% |
| `estimasi_selesai` | 10 | 4.7% | 6 | 4 | 60% |
| `status_pesanan` | 10 | 4.7% | 6 | 4 | 60% |
| `persetujuan_kontak` | 10 | 4.7% | 6 | 4 | 60% |
| `bahan_tambahan` | 10 | 4.7% | 6 | 4 | 60% |
| `bukti_transaksi` | 10 | 4.7% | 6 | 4 | 60% |
| `lokasi_toko` | 10 | 4.7% | 6 | 4 | 60% |
| `alihkan_petugas` | 10 | 4.7% | 6 | 4 | 60% |
| `luar_layanan` | 12 | 5.7% | 7 | 5 | 58% |
| `jam_operasional` | 10 | 4.7% | 6 | 4 | 60% |
| `metode_pembayaran` | 10 | 4.7% | 6 | 4 | 60% |
| `promo_potongan` | 10 | 4.7% | 6 | 4 | 60% |
| `cara_pakai_mesin` | 10 | 4.7% | 6 | 4 | 60% |
| `ketersediaan_mesin` | 10 | 4.7% | 6 | 4 | 60% |
| `batas_penyimpanan` | 10 | 4.7% | 6 | 4 | 60% |
| `pengambilan_diwakilkan` | 10 | 4.7% | 6 | 4 | 60% |
| `layanan_lain` | 10 | 4.7% | 6 | 4 | 60% |
| `pembatalan_pesanan` | 10 | 4.7% | 6 | 4 | 60% |

## Cek kebocoran

- test -> train: kemiripan tertinggi **0.68**, sama persis 0, parafrase dekat (cosine >= 0.8) 0
- luar_topik_uji -> train: kemiripan tertinggi **0.40**, sama persis 0, parafrase dekat (cosine >= 0.8) 0
- luar_topik_uji -> test: kemiripan tertinggi **0.39**, sama persis 0, parafrase dekat (cosine >= 0.8) 0
- pasangan parafrase review manual (`data/parafrase_manual.csv`, sama = ya): 128, menyeberang train/test **0**
