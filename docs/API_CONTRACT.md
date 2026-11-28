# Kontrak API — DRAFT

> Disepakati Minggu 1. Base URL: `/api/v1`. Setiap perubahan endpoint diupdate di sini dalam PR yang sama.

| Method | Path | Fungsi | Status |
|---|---|---|---|
| GET | `/customers?q=` | Cari pelanggan lama | draft |
| POST | `/customers` | Tambah pelanggan (nomor hanya disimpan jika `consent=true`) | draft |
| GET | `/services` | Katalog layanan & harga | draft |
| POST | `/orders` | Buat order, hitung mesin/koin/total | draft |
| GET | `/orders/:id` | Detail order + riwayat status | draft |
| PATCH | `/orders/:id/status` | Ubah status (Diterima → Dicuci → Dikeringkan → Siap diambil → Sudah diambil) | draft |
| POST | `/orders/:id/payment` | Konfirmasi pembayaran + metode | draft |
| GET | `/invoices/:token` | Invoice publik tanpa nomor kontak | draft |
| GET | `/reports?from=&to=` | Ringkasan order & pendapatan | draft |
| GET | `/reports/export?from=&to=` | Ekspor CSV | draft |
| PUT | `/settings/services` | Ubah harga (butuh PIN owner) | draft |
| POST | `/assistant` | Proxy ke ai-service | draft |

## Format error

```json
{ "status": "fail", "message": "Berat wajib diisi dan lebih dari 0" }
```

## Contoh: `POST /orders`

Request, response, dan field lengkap ditulis di sini oleh FEBE.
