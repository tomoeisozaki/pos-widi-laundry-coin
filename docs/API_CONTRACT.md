# Kontrak API

> Disepakati Minggu 1. Base URL: `/api/v1`. Setiap perubahan endpoint diupdate di sini dalam PR yang sama.
>
> **Autentikasi:** semua rute selain `/health`, `/invoices/:token`, dan `POST /invoices/:token/review` memerlukan header `Authorization: Bearer <access_token Supabase>` saat backend berjalan dalam mode Supabase. Login dilakukan di frontend lewat Supabase Auth (tidak ada endpoint login di backend).
>
> **Swagger UI:** `GET /api-docs` (publik) menyajikan seluruh endpoint di bawah, dengan tombol **Authorize** untuk Bearer token dan contoh payload. Sumber spesifikasi OpenAPI 3.0: [`backend/src/docs/openapi.js`](../backend/src/docs/openapi.js) — update file itu setiap kali kontrak berubah.

| Method | Path | Fungsi | Status |
|---|---|---|---|
| GET | `/health` | Cek kesehatan backend | implemented |
| GET | `/customers?q=` | Cari pelanggan lama | implemented |
| POST | `/customers` | Tambah pelanggan (nomor hanya disimpan jika `consent=true`); nomor sudah terdaftar -> `409` | implemented |
| PUT | `/customers/:id` | Ubah nama, nomor WhatsApp, segmen, dan persetujuan pelanggan | implemented |
| DELETE | `/customers/:id` | Hapus pelanggan; nota lama tetap ada dengan `customer_id: null` | implemented |
| GET | `/services` | Katalog layanan, harga, kapasitas mesin, nilai koin, jam buka | implemented |
| GET | `/orders` | Daftar order + filter `status`, `q`, `from`, `to` | implemented |
| POST | `/orders` | Buat order, hitung mesin/koin/total di server | implemented |
| GET | `/orders/:id` | Detail order + riwayat status | implemented |
| PATCH | `/orders/:id/status` | Ubah status (`Diterima` -> `Dicuci` -> `Dikeringkan` -> `Dilipat` -> `Siap diambil` -> `Sudah diambil`) | implemented |
| POST | `/orders/:id/payment` | Konfirmasi pembayaran + metode (`Tunai` / `QRIS`) | implemented |
| GET | `/invoices/:token` | Invoice publik tanpa nomor kontak (+ ulasan pelanggan & balasan owner bila ada) | implemented |
| POST | `/invoices/:token/review` | Kirim ulasan pelanggan dari halaman invoice publik (`{ "review": "..." }`); otomatis klasifikasi sentimen bila AI aktif; duplikat -> `409` | implemented |
| GET | `/reviews` | Rangkuman sentimen (`positif`, `negatif`, `belum_dibalas`) & daftar ulasan pelanggan untuk Owner | implemented |
| POST | `/reviews/:id/reply` | Simpan/ubah balasan Owner terhadap ulasan pelanggan (`{ "reply": "..." }`) | implemented |
| GET | `/reports?from=&to=` | Ringkasan order & pendapatan | implemented |
| GET | `/reports/export?from=&to=` | Ekspor CSV | implemented |
| GET | `/settings` | Ambil konfigurasi tarif, profil toko, dan daftar karyawan (dari tabel `staff` saat Supabase aktif) | implemented |
| POST | `/settings/staff` | Tambah karyawan ke tabel `staff` dengan ID berikutnya (butuh `pin` owner 6 digit angka) | implemented |
| DELETE | `/settings/staff/:id` | Hapus karyawan dari tabel `staff` (butuh `pin` owner 6 digit angka) | implemented |
| PUT | `/settings/services` | Ubah harga layanan atau profil toko (butuh `pin` owner 6 digit angka; `new_staff` tetap diterima) | implemented |
| PUT | `/settings/pin` | Ganti PIN Owner (`{ oldPin, newPin }`, `newPin` 6 digit angka); PIN lama salah -> `401` | implemented |
| POST | `/settings/verify-pin` | Verifikasi PIN Owner aktif (`{ pin }`) sebelum membuat PIN baru; salah -> `403` | implemented |
| POST | `/settings/reset-pin` | Setel ulang PIN Owner dengan kata sandi akun Owner (`{ email, password, newPin }`); hanya akun Owner yang login | implemented |
| POST | `/assistant` (alias `/assistant/ask`) | Pertanyaan layanan untuk Kasir dan Owner. Ringkasan data toko dan fallback laporan tersedia untuk akun dengan `app_metadata.role=owner` pada mode Supabase. Permintaan laporan tanpa role Owner mendapat `403`. | implemented |
| POST | `/assistant/sentiment` | Analisis ulasan untuk Owner, `{ "message": "..." }` maksimal 500 karakter. Respons `data: { sentiment, confidence }`, `503` saat model tidak tersedia. | implemented |
| GET | `/reports/dashboard-health` | Pemeriksaan dashboard bagi Owner. Respons `data: { available: true/false }`. Backend mengecek URL Streamlit dari konfigurasi server. | implemented |

Endpoint `/assistant` dan `/assistant/sentiment` mencatat keputusan inferensi pada tabel `ai_inferences` (migrasi 006). Metadata mencakup waktu, tugas, label, keyakinan, sumber, dan status layanan. Isi percakapan, jawaban, serta nomor dan identitas pelanggan tidak disimpan. Apabila penyimpanan log gagal, jawaban asisten tetap dikembalikan.

## Format error

```json
{ "status": "fail", "message": "Berat wajib diisi dan lebih dari 0" }
```

## Contoh: `POST /orders`

- Kirim `sabun_qty` dan `pelembut_qty` sebagai jumlah sachet bilangan bulat. `0` berarti pelanggan membawa sendiri. Klien lama yang hanya mengirim `sabun` atau `pelembut` sebagai boolean tetap memakai perhitungan per mesin.
- Untuk jasa Turunin pada layanan tunggal, kirim `service_id` bernilai `cuci` atau `kering` dan `jasa_turunin: true`. Untuk Cuci + Kering + Turunin, gunakan `service_id: "cuci-kering-turunin"`. Biaya jasanya mengikuti selisih harga kedua paket gabungan di katalog (`turuninFee` di `GET /services`).
- Jika `customer_segment` dihilangkan, order memakai segmen pelanggan terdaftar bila tersedia. Pelanggan tanpa segmen dapat menyimpan order dengan `customer_segment: null`.
- Form Kasir menampilkan Tunai dan QRIS. API masih menerima `Bayar nanti` untuk klien lama. Nota lama dapat dilunasi lewat endpoint pembayaran.

Request:

```json
{
  "customer_id": null,
  "customer_name": "Sari Wulandari",
  "customer_phone": "081234560001",
  "customer_segment": "Ibu rumah tangga",
  "consent": true,
  "berat_kg": 9,
  "service_id": "cuci-kering-turunin",
  "sabun_qty": 0,
  "pelembut_qty": 0,
  "metode_bayar": "QRIS",
  "sterile_confirmed": true,
  "kasir_name": "Dewi",
  "staff_id": "STF-01",
  "staff_name": "Dewi",
  "staff_code": "STF-01"
}
```

Response (`201 Created`):

```json
{
  "status": "success",
  "data": {
    "id": "uuid",
    "no_order": "WLG-20261204-001",
    "invoice_token": "a1b2c3d4e5f60708",
    "created_at": "2026-12-04T13:30:00.000Z",
    "estimated_ready_at": "2026-12-04T15:30:00.000Z",
    "customer_id": "PLG-0001",
    "customer_name": "Sari Wulandari",
    "customer_phone": "081234560001",
    "customer_segment": "Ibu rumah tangga",
    "consent": true,
    "berat_kg": 9,
    "layanan": "Cuci + Kering + Turunin",
    "service_id": "cuci-kering-turunin",
    "sabun": false,
    "pelembut": false,
    "sabun_qty": 0,
    "pelembut_qty": 0,
    "jumlah_mesin": 2,
    "jumlah_koin": 4,
    "harga_per_mesin": 25000,
    "biaya_layanan": 50000,
    "biaya_sabun": 0,
    "biaya_pelembut": 0,
    "biaya_tambahan": 0,
    "total": 50000,
    "tipe_layanan": "jasa_petugas",
    "metode_bayar": "QRIS",
    "payment_status": "Lunas",
    "paid_at": "2026-12-04T13:30:00.000Z",
    "status": "Diterima",
    "status_pipeline": ["Diterima", "Dicuci", "Dikeringkan", "Siap diambil", "Sudah diambil"],
    "status_history": [
      {
        "status": "Diterima",
        "timestamp": "2026-12-04T13:30:00.000Z",
        "note": "Customer masuk area steril tanpa alas kaki, cucian ditimbang di kasir"
      }
    ],
    "machine_numbers": [1, 2],
    "kasir_name": "Dewi",
    "staff_id": "STF-01",
    "staff_code": "STF-01",
    "sterile_confirmed": true
  }
}
```

## Contoh: `GET /invoices/:token`

Mengembalikan nota publik tanpa field `customer_phone` beserta `flowchart_steps` (panduan lanjutan self-service atau jasa petugas) dan `store`. Token tidak cocok mengembalikan `404`.
