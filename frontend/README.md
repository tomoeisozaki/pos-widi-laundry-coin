# Frontend — FS

Vite, Bootstrap 5, React-Bootstrap, dan Axios. Halaman order, pelanggan, status cucian, invoice, laporan, pengaturan, dan asisten AI.

## Desain dan wireframe tim

[UI Sistem Kasir Widi Laundry — Figma](https://www.figma.com/design/p1KbTLwfRw6jEgqvPowkvv/UI-Sistem-Kasir-Widi-Laundry?t=G9DISX1KOa2Wsk6A-0) adalah referensi wireframe yang diberikan tim.

- Warna biru laut `#0b5369` menjadi penanda aksi utama, dengan latar terang dan kartu putih agar data order mudah dipindai petugas.
- Plus Jakarta Sans dipakai untuk label, angka dan formulir. Hierarki ukuran dan ketebalan membedakan total biaya, judul, dan keterangan.
- Tata letak desktop menempatkan ringkasan di samping form agar kasir melihat total sambil memasukkan data. Pada layar kecil ringkasan dan form disusun vertikal, mengikuti grid responsif Bootstrap.
- Status pembayaran, pilihan layanan, dan peringatan menggunakan teks bersama warna sehingga informasi tetap dapat dipahami tanpa bergantung pada warna saja.

Axios dipusatkan di `src/api/http.js` untuk request bersesi Supabase, ekspor CSV, pesan error jaringan, dan pembatalan request. Halaman Laporan mengecek ketersediaan dashboard melalui backend sebelum membuka iframe dan memperlihatkan tindakan coba lagi bila dashboard gagal dimuat.

```bash
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:3000/api/v1
npm run dev
```

Selama backend/AI belum siap, pakai data mock sesuai [`docs/API_CONTRACT.md`](../docs/API_CONTRACT.md).
