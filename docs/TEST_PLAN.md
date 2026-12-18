# Rencana & Hasil Uji

| ID | Fitur | Skenario | Hasil yang diharapkan | PJ | Tanggal | Penguji | Hasil | Bukti |
|---|---|---|---|---|---|---|---|---|
| T01 | Order & kalkulasi | 9 kg Cuci + Kering + jasa petugas; ulangi berat kosong/0 | 2 mesin, total Rp50.000; berat kosong/0 ditolak | FEBE | 2026-12-14 | Otomatis | Lulus | `backend/tests/api.test.js` — T01 |
| T02 | Pelanggan & persetujuan | Simpan nomor tanpa/dengan centang; pilih pelanggan lama | Tanpa persetujuan ditolak; dengan persetujuan tersimpan; data terisi otomatis | FEBE | 2026-12-14 | Otomatis | Lulus | `backend/tests/api.test.js` — T02 |
| T03 | Status cucian | Ubah status tiap tahap s.d. Sudah diambil | Status & waktu tercatat di riwayat | FEBE | 2026-12-14 | Otomatis | Lulus | `backend/tests/api.test.js` — T03 |
| T04 | Pembayaran & invoice | Konfirmasi QRIS; buka invoice; token salah | Lunas; invoice tanpa nomor kontak, barcode nomor order; token salah ditolak | FEBE | 2026-12-14 | Otomatis | Lulus | `backend/tests/api.test.js` — T04 |
| T05 | WhatsApp | Tombol WA pada order Siap diambil | WA terbuka dengan pesan berisi nomor order & status | FEBE | 2026-12-14 | Otomatis (unit) | Lulus — pesan & nomor WA benar | `frontend/src/utils/format.js` — `buildWhatsappMessage`, `normalizeWaPhone` |
| T06 | Laporan & CSV | Filter tanggal, ekspor CSV, rentang terbalik | Ringkasan sesuai; CSV terunduh; rentang invalid ada pesan | FEBE/DS | 2026-12-14 | Otomatis | Lulus | `backend/tests/api.test.js` — T06 |
| T07 | Pengaturan | Ubah harga & tambah karyawan, PIN benar/salah | Tersimpan & dipakai order berikutnya; PIN salah ditolak | FEBE | 2026-12-14 | Otomatis | Lulus | `backend/tests/api.test.js` — T07 |
| T08 | Asisten AI | Tanya tarif/jam buka; 10 pertanyaan luar topik; matikan AI | Intent benar; luar topik ditolak sopan; order tetap jalan | AI | 2026-12-14 | Otomatis | Lulus | `ai-service/test_domain_gate.py`, `backend/tests/api.test.js` T08/T08b |
| T09 | Dashboard & forecast | Upload CSV kolom kurang; jalankan evaluasi | Pesan kolom kurang; MAE model & baseline tampil | DS | 2026-12-14 | Otomatis | Lulus | `data-science/test_app.py` |
| T10 | Uji pengguna PIC | Petugas coba alur order → WA | Selesai tanpa hitung manual; feedback PIC tercatat | Semua | | | Belum dijalankan — menunggu sesi PIC | |

## Hasil suite otomatis (16 Desember 2026)

| Perintah | Hasil |
|---|---|
| `cd backend && npm test` | 30 tes lulus |
| `cd frontend && npm test` | 10 tes lulus |
| `cd frontend && npm run build` | Build berhasil |
| `cd ai-service && python test_domain_gate.py` | 16 tes lulus pada 17 Desember 2026, termasuk 12/12 pertanyaan luar topik ditolak |
| `cd data-science && python test_app.py` | 2 pemeriksaan lulus (dashboard tanpa error, CSV kurang kolom ditolak) |
| `cd data-science && python validasi_data.py` | 15/15 aturan LULUS |
| `cd ai-service && python scripts/validasi_dataset.py` | 14 aturan lulus |
| `cd ai-service && python train_and_eval.py` | Macro-F1 test sintetis 0,6302 untuk Logistic Regression dan 0,6111 untuk ComplementNB |

## Uji deployment asisten (17 Desember 2026)

| Skenario | Hasil | Bukti |
|---|---|---|
| Buka web kasir | HTTP `200`. Frontend memakai backend Render pada konfigurasi produksi. | [Web kasir di Vercel](https://widi-laundry-coin.vercel.app/) |
| Cek kesehatan backend dan AI service | Keduanya mengembalikan `status: ok`. AI service memuat Logistic Regression dengan macro-F1 uji sintetis `0.6302`. | [Backend](https://pos-widi-laundry-coin.onrender.com/api/v1/health) · [AI service](https://pos-widi-laundry-coin-rggf.onrender.com/health) |
| Panggil asisten tanpa sesi login | HTTP `401`, sesuai autentikasi Supabase pada backend online. | `POST /api/v1/assistant` |
| Tanya tarif dari sesi yang sudah login | Lulus berdasarkan uji pengguna. Label **Gemini** muncul pada sebagian percobaan dan **Basis pengetahuan lokal** pada percobaan lain. Kedua label menunjukkan backend menerima jawaban dari AI service. | Label jawaban pada [web kasir](https://widi-laundry-coin.vercel.app/) |

## Uji perubahan kasir dan nota (17 Desember 2026)

| Skenario | Hasil | Bukti |
|---|---|---|
| Cuci + Turunin 8 kg dan Kering + Turunin 8,01 kg | Satu dan dua mesin. Masing-masing satu koin per mesin dan status mengikuti layanan yang dipilih. | `backend/tests/api.test.js` |
| Kering + Turunin dengan 3 sachet sabun dan 1 sachet pelembut | Tambahan Rp8.000 untuk dua mesin. Total Rp38.000. Jumlah sachet tampil di respons nota, dan jumlah pecahan ditolak. | `backend/tests/api.test.js` |
| Susun nota elektronik untuk WhatsApp | Pesan mencantumkan jumlah sachet, biaya, status pembayaran, dan tautan nota. | `frontend/tests/format.test.js` |
| Periksa izin CORS ubah status di Render | Preflight `OPTIONS` merespons `204` dan mengizinkan `PATCH` dari origin Vercel. | `OPTIONS /api/v1/orders/:id/status` |
| Coba ubah status dan lampirkan QR PNG melalui web kasir | Perlu diuji lewat sesi kasir setelah perubahan dipasang. | Halaman Status dan Invoice |

## Uji penutupan checklist (18 Desember 2026)

| Suite atau fitur | Hasil lokal | Bukti |
|---|---|---|
| Backend | 35 tes lulus, meliputi proxy sentimen, log inferensi mode JSON dan kontrak penyimpanan Supabase, kegagalan dashboard, dan penolakan 12/12 pertanyaan luar topik saat AI offline | `backend/tests/api.test.js`, `backend/tests/supabaseStore.test.js` |
| Frontend | 16 tes lulus, termasuk Axios dengan auth, CSV, dan error API. Build produksi berhasil. | `frontend/tests/http.test.js` |
| AI | 19 tes lulus, termasuk FAISS, Swagger dengan kunci internal, sentimen, dan simulasi timeout/429 Gemini | `ai-service/test_domain_gate.py` |
| RAG + Gemini | Pertanyaan tarif sintetis via FastAPI lokal berhasil dijawab dari `source: gemini` dengan intent `harga_layanan`. Indeks memuat 22 dokumen. | Pengujian langsung 18 Desember, lihat `ai-service/README.md` |
| Sentimen | 60 ulasan latih dan 16 ulasan uji sintetis, macro-F1 0,7460 | `ai-service/train_sentiment.py` |
| Dataset DS | 17/17 aturan lulus pada data bersih. Dataset mentah menghasilkan kegagalan pada delapan aturan yang diharapkan. | `data-science/validasi_data.py` |
| Konsistensi DS dan AI | 25/25 fakta cocok dengan jawaban efektif yang dipakai AI service. | `data-science/cek_konsistensi.py` |
| Dashboard DS | Tiga pemeriksaan lulus (aturan kasir terbaru, render dashboard dan metrik, CSV tidak lengkap). | `data-science/test_app.py` |
| Notebook EDA | Seluruh cell dieksekusi ulang dan output disimpan. | `data-science/notebook_wrangling_eda.ipynb` |
| Responsivitas Chrome headless (akun dan transaksi fiktif, server lokal) | Kasir dan Laporan berhasil pada lebar 360, 768, dan 1440 px tanpa overflow halaman. Simpan order Rp38.000, draf WhatsApp, QR PNG, ubah status, sentimen, fallback dashboard dan tiga log inferensi sentimen lulus. | Pengujian browser lokal 18 Desember 2026 |

Verifikasi produksi setelah migrasi 006 diperlukan untuk riwayat inferensi Supabase dan fitur Owner terbaru. T10 menunggu uji langsung dengan PIC. [Wireframe Figma tim](https://www.figma.com/design/p1KbTLwfRw6jEgqvPowkvv/UI-Sistem-Kasir-Widi-Laundry?t=G9DISX1KOa2Wsk6A-0) telah didokumentasikan. Kanal WhatsApp masih menggunakan click-to-chat sesuai Project Plan karena akses WhatsApp Cloud API belum tersedia.

Uji manual yang masih perlu dilakukan bersama PIC: klik tombol WA di browser (T05), uji pengguna alur order → WA (T10), dan pengecekan tampilan di perangkat toko.


Bug dicatat sebagai GitHub Issue (label `bug`), tulis ID uji di judul, uji ulang setelah fix.
