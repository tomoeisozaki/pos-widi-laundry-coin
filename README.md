# POS Widi Laundry Coin Gatsu

Sistem pencatatan transaksi dan pemberitahuan status cucian — Capstone Asah 2026, tim **A26-CS158**.

Empat layanan berjalan bersamaan: **backend** (`:3000`), **AI service** (`:8000`), **dashboard Streamlit** (`:8501`), dan **frontend** (`:5173`).

## Struktur

| Folder | Isi | Role |
|---|---|---|
| [`frontend/`](frontend/) | Web kasir & owner (Vite + Bootstrap 5 + Axios) | FS |
| [`backend/`](backend/) | REST API `/api/v1` (Express + Joi) | FS |
| [`ai-service/`](ai-service/) | Klasifikasi intent, RAG FAISS, Gemini, dan model sentimen (FastAPI + scikit-learn) | AI |
| [`data-science/`](data-science/) | Data sintetis, EDA, dashboard Streamlit, forecast | DS |
| [`docs/`](docs/) | Kontrak API, rencana uji, panduan petugas, laporan analisis | Semua |

## Prasyarat

- **Node.js 20+** dan npm
- **Python 3.12** untuk menjalankan AI service dan dashboard sesuai lingkungan pengujian integrasi
- Akun **Supabase** untuk login frontend dan penyimpanan data (opsional untuk demo backend: bisa memakai file JSON lokal)

## Menjalankan keempat layanan

Buka **empat terminal** di root repo dan jalankan berurutan: backend → AI service → Streamlit → frontend.

### Terminal 1 — Backend (`:3000`)

```powershell
cd backend
npm install
Copy-Item .env.example .env
# Edit .env:
#   SUPABASE_URL=...                 (kosongkan untuk memakai file JSON lokal)
#   SUPABASE_SERVICE_ROLE_KEY=...    (kosongkan untuk memakai file JSON lokal)
#   OWNER_PIN=123456
#   AI_SERVICE_URL=http://localhost:8000
npm run seed   # opsional: data contoh pelanggan/order untuk JSON store
npm run dev
```

Cek: `http://localhost:3000/api/v1/health` → `{"status":"ok"}`.

> Jika `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` kosong, backend otomatis memakai `backend/data/db.json`. Jika diisi, data disimpan di Supabase.

### Terminal 2 — AI Service (`:8000`)

```powershell
cd ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python train_and_eval.py          # wajib sekali: membuat intent_model.joblib
python train_sentiment.py          # membuat model sentimen tambahan
Copy-Item .env.example .env      # isi GEMINI_API_KEY (opsional; tanpa key tetap jalan)
uvicorn main:app --host 0.0.0.0 --port 8000
```

Cek: `http://localhost:8000/health` (menampilkan `gemini_configured`) dan dokumentasi interaktif `http://localhost:8000/docs`.

Jika `intent_model.joblib` belum ada, server gagal memuat model. Jalankan `python train_and_eval.py` lebih dulu, atau unduh model siap pakai (pastikan disimpan di `ai-service/`):

- **Intent model (`intent_model.joblib`):** https://drive.google.com/file/d/1oHt3raoHeBkvXMp8eTGjVUg3PFJXsbYe/view?usp=drive_link
- **Sentiment model (`sentiment_model.joblib`):** https://drive.google.com/file/d/1nCHSShXBLVMBYzWuM6lM6ZvGBEnpj49P/view?usp=drive_link

Owner bisa meminta analitik lewat asisten, termasuk jumlah pelanggan, omzet, layanan terlaris, dan order aktif. Backend mengirim ringkasan `store_context` dari akun dengan `app_metadata.role=owner` saat memakai Supabase. Kasir bisa bertanya tentang layanan dari ikon robot yang sama.

### Terminal 3 — Dashboard Streamlit (`:8501`)

```powershell
cd data-science
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
streamlit run app.py
```

Buka `http://localhost:8501`. Dashboard memakai **data sintetis** dan menampilkan banner peringatan. Agar bisa di-embed di halaman Laporan, `data-science/.streamlit/config.toml` sudah menonaktifkan CORS/XSRF untuk demo lokal.

### Terminal 4 — Frontend (`:5173`)

```powershell
cd frontend
npm install
Copy-Item .env.example .env
# Edit .env:
#   VITE_API_URL=http://localhost:3000/api/v1
#   VITE_SUPABASE_URL=...
#   VITE_SUPABASE_ANON_KEY=...
#   VITE_STREAMLIT_URL=http://localhost:8501/?embed=true
npm run dev
```

Buka `http://localhost:5173`, lalu login.

## Akun demo & PIN pengujian

- **PIN owner:** `123456` (6 digit angka; default dari `OWNER_PIN` di `backend/.env` bila valid 6 digit angka, selain itu `123456`). Nilai tersimpan permanen di `db.json` (JSON store) atau kolom `owner_pin` tabel `settings` (Supabase). Owner dapat menggantinya di halaman **Pengaturan → Pengaturan Akun → Perbarui PIN** (verifikasi PIN lama, atau tautan “Lupa PIN?” dengan kata sandi akun Owner).
- **Login frontend:** memakai **Supabase Auth**. Repo tidak menyimpan akun demo karena kredensial bersifat rahasia. Buat satu user demo di Supabase Dashboard → **Authentication → Users → Add user**, misalnya:
  - Email: `kasir@widi.local` — password `WidiLaundry2026!`
  - Email owner: `owner@widilaundry.com`
  - Setelah user dibuat, login dengan kredensial tersebut. Peran diambil dari `app_metadata.role` (disarankan, hanya bisa diubah lewat dashboard/service role), lalu fallback `user_metadata.role`, lalu email yang mengandung kata `owner`. Kasir diarahkan ke `/kasir`, owner ke `/laporan`. Untuk produksi set `app_metadata.role` di Supabase agar role tidak bisa dinaikkan sendiri oleh pengguna.
- **Uji API backend tanpa frontend:** buka **`http://localhost:3000/api-docs`** (Swagger UI publik). Klik **Authorize**, tempel `access_token` dari sesi Supabase (DevTools → Application → Local Storage → `sb-*-auth-token`), lalu coba setiap endpoint beserta contoh payload. Backend tidak menyediakan endpoint login sendiri; di mode JSON store (tanpa Supabase) tombol ini tidak diperlukan.
- **Pelanggan contoh** (setelah `npm run seed`, hanya untuk JSON store): Sari Wulandari (`081234560001`), Budi Santoso (`081234560002`), Rina Hapsari (`081234560003`), semuanya sudah menyetujui kontak.

> Ganti PIN dan password demo sebelum dipakai di toko sungguhan. Jangan commit `.env` atau kredensial asli.

## Konfigurasi environment

| File | Variabel | Fungsi |
|---|---|---|
| `backend/.env` | `PORT` | Port backend (default 3000) |
| | `AI_SERVICE_URL` | Base URL AI service, tanpa `/ask` (default `http://localhost:8000`) |
| | `INTERNAL_AI_KEY` | Kunci bersama dengan `ai-service`; dikirim otomatis sebagai header `X-Internal-Key` |
| | `OWNER_PIN` | PIN awal aksi pengaturan, wajib 6 digit angka (default `123456`; dipakai hanya saat PIN belum tersimpan) |
| | `FRONTEND_URL` | Origin frontend yang diizinkan (satu URL produksi). Alias lama: `CORS_ORIGIN` |
| | `RATE_LIMIT_MAX` | Maksimal request per IP per 10 menit untuk `/api/v1` (default 120) |
| | `OWNER_EMAILS` | Opsional: daftar email akun Owner dipisah koma sebagai cadangan. Urutan cek role: `app_metadata.role` → `user_metadata.role` → `OWNER_EMAILS` → email mengandung kata `owner`. |
| | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Kredensial Supabase; kosong = JSON store |
| `ai-service/.env` | `INTERNAL_AI_KEY` | Samakan dengan backend. Bila diisi, `/ask` menolak request tanpa header `X-Internal-Key` yang cocok (401); `/health` tetap publik |
| | `AI_ALLOWED_ORIGINS` | Daftar origin browser dipisah koma (kosong = localhost:5173 & localhost:8501) |
| `frontend/.env` | `VITE_API_URL` | Base URL API `/api/v1` |
| | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Kredensial Supabase untuk login |
| | `VITE_STREAMLIT_URL` | URL embed dashboard, default `http://localhost:8501/?embed=true` |

## Deploy (Vercel + Render)

| Layanan | Platform | Setting |
|---|---|---|
| `frontend/` | Vercel | Root Directory `frontend`; Build `npm run build`; Output `dist`. Env: `VITE_API_URL=https://<backend>.onrender.com/api/v1`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_STREAMLIT_URL=https://<streamlit>.streamlit.app/?embed=true`. `frontend/vercel.json` sudah menangani refresh pada rute SPA (`/invoice/:token`, `/status`, dll). |
| `backend/` | Render (Web Service) | Root Directory `backend`; Build `npm ci`; Start `npm start`; Node 20+. Env: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `NODE_ENV=production`, `FRONTEND_URL=https://<frontend>.vercel.app`, `AI_SERVICE_URL=https://<ai-service>.onrender.com`, `INTERNAL_AI_KEY=<kunci-acak>`, `OWNER_PIN`/`OWNER_EMAILS` (opsional), `RATE_LIMIT_MAX` (opsional). Jangan pernah menaruh `SUPABASE_SERVICE_ROLE_KEY` di env frontend/Vercel. |
| `ai-service/` | Render (Web Service) | Root Directory `ai-service`; Build `pip install -r requirements.txt`; Start `uvicorn main:app --host 0.0.0.0 --port $PORT`; env `GEMINI_API_KEY` dan `INTERNAL_AI_KEY` (harus sama dengan backend). Karena `/ask` dijaga kunci internal, service ini aman walau URL-nya publik. |
| `data-science/` | Streamlit Community Cloud | Main file `app.py`. `data-science/.streamlit/config.toml` hanya untuk demo lokal (CORS/XSRF dimatikan); untuk deploy publik hapus file itu atau set `enableCORS = true` dan `enableXsrfProtection = true`. |

Tambahkan URL produksi frontend ke **Supabase → Authentication → URL Configuration → Redirect URLs** (`https://<frontend>.vercel.app/login`) agar tautan reset kata sandi berfungsi.

Untuk deploy versi kasir dengan jumlah sachet, terapkan [migrasi kuantitas bahan tambahan](supabase/migrations/005_order_addon_quantities.sql) di Supabase terlebih dahulu, lalu deploy backend dan frontend. Kolom baru menyimpan jumlah pada transaksi baru. Aplikasi membaca kembali nota lama dengan jumlah bahan tambahan sesuai perhitungan lama.

Untuk riwayat inferensi, terapkan [migrasi 006](supabase/migrations/006_ai_inferences.sql) sebelum verifikasi versi ini di produksi. Backend menyimpan metadata keputusan intent dan sentimen. Kegagalan menyimpan metadata tidak menghentikan jawaban asisten. Untuk pemeriksaan dashboard, `STREAMLIT_URL` di backend mengikuti alamat Streamlit yang dipakai frontend. Default produksi adalah `https://widi-laundry-streamlit.onrender.com`, default lokal `http://127.0.0.1:8501`.

## Pengujian

Jalankan dari root repo:

```powershell
# Backend: tes API, peran, Swagger, dan log inferensi
cd backend; npm test

# Frontend: utilitas, prioritas role, dan Axios
cd ..\frontend; npm test

# AI service: domain gate + kunci internal
cd ..\ai-service; .\.venv\Scripts\python.exe test_domain_gate.py

# Dashboard: smoke test, aturan kasir terbaru, dan validasi CSV kurang kolom
cd ..\data-science; .\.venv\Scripts\python.exe test_app.py
```

Hasil pengujian lokal (18 Desember 2026):

| Suite | Hasil |
|---|---|
| Backend (`npm test`) | **35/35 lulus**, termasuk penolakan 12 pertanyaan di luar topik saat AI offline |
| Frontend (`npm test`, `npm run build`) | **16/16 lulus**, build berhasil |
| AI service (`unittest`) | **19/19 lulus**, termasuk **12/12 pertanyaan luar topik ditolak** |
| Data science (`test_app.py`) | **3/3 pemeriksaan lulus** |
| Validasi data sintetis | **17/17 aturan LULUS**, 25/25 fakta sesuai jawaban AI |
| AI macro-F1 uji sintetis | Logistic Regression **0,6302**, ComplementNB **0,6111** |
| Model sentimen | Macro-F1 **0,7460** pada 16 ulasan uji sintetis |
| Forecast MAE | Linear Regression (+ hari) **4,33**, LR tanpa hari **4,56**, baseline **4,10** order/hari |

Rincian hasil dan interpretasi ada di [`docs/LAPORAN_ANALISIS.md`](docs/LAPORAN_ANALISIS.md). Rencana uji manual ada di [`docs/TEST_PLAN.md`](docs/TEST_PLAN.md).

## Dokumentasi

- [`docs/GUIDELINE.md`](docs/GUIDELINE.md) — guideline bergambar: dari membuka aplikasi sampai order, nota, status, laporan, dan pengaturan
- [`docs/PANDUAN_PETUGAS.md`](docs/PANDUAN_PETUGAS.md) — panduan langkah demi langkah kasir & owner
- [`docs/LAPORAN_ANALISIS.md`](docs/LAPORAN_ANALISIS.md) — analisis data sintetis, evaluasi intent, dan forecast
- [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) — kontrak endpoint `/api/v1`
- [`docs/TEST_PLAN.md`](docs/TEST_PLAN.md) — rencana dan hasil pengujian
- README tiap folder: [`backend/`](backend/README.md), [`frontend/`](frontend/README.md), [`ai-service/`](ai-service/README.md), [`data-science/`](data-science/README.md)

## Jika ada masalah

| Gejala | Penyebab umum |
|---|---|
| Login gagal | `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` salah, atau user belum dibuat di Supabase |
| Data order tidak muncul | Backend mati atau `VITE_API_URL` salah; cek `:3000/api/v1/health` |
| Asisten selalu menampilkan “Fallback lokal” | Cek `/health` milik AI service dan konfigurasi `AI_SERVICE_URL` serta `INTERNAL_AI_KEY` di backend. |
| Dashboard di Laporan kosong | Streamlit mati atau URL embed salah; cek `:8501` |
| Port sudah dipakai | Hentikan proses lama atau ubah `PORT`/port uvicorn/streamlit |

## Alur kerja Git

1. Ambil issue di GitHub Projects, assign ke diri sendiri.
2. `git switch main && git pull`
3. Buat branch dengan prefix role: `fe/…`, `be/…`, `ai/…`, `ds/…`, `docs/…`
   contoh: `git switch -c be/endpoint-order`
4. Commit kecil-kecil, push, buka **Pull Request ke `main`**, tulis `Closes #<issue>`.
5. Minimal 1 approval (otomatis diminta lewat `CODEOWNERS`), lalu merge dan hapus branch.

Aturan:
- Jangan push langsung ke `main`.
- Perubahan endpoint **wajib** update [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) di PR yang sama.
- Jangan commit `.env`, API key, atau data pelanggan asli. Semua data analisis = **sintetis**.

## AI coding assistant

Repo ini memakai aturan [ponytail](https://github.com/DietrichGebert/ponytail) (lazy senior dev mode) untuk semua agent AI.

| Agent | Cara aktif |
|---|---|
| Claude Code | Otomatis lewat `.claude/settings.json`: terima prompt *trust folder* + install plugin saat membuka repo. Butuh `node` di PATH. |
| Zed, Cursor, Codex, Copilot, Windsurf, Cline, Amp, Antigravity, Jules, Kilo, dll. | Otomatis membaca `AGENTS.md` di root repo. |
| Gemini CLI | Jalankan `gemini extensions install https://github.com/DietrichGebert/ponytail`. |

`AGENTS.md` = instruksi setup (bagian atas, milik tim) + salinan ponytail (bagian bawah, jangan diedit; untuk update salin ulang dari sumbernya).

### taste-skill (desain frontend)

Plugin [taste-skill](https://github.com/Leonxlnx/taste-skill) untuk desain UI. Butuh **Node 22+** dan Chrome/Edge/Chromium (untuk cek di browser).

| Agent | Cara aktif |
|---|---|
| Claude Code | Otomatis lewat `.claude/settings.json` (sama seperti ponytail). |
| Codex | `codex plugin marketplace add Leonxlnx/taste-skill` lalu `codex plugin add taste-skill@taste-skill` |
| Agent lain (Cursor, Copilot, Zed, dll.) | Agent otomatis menawarkan install di pesan pertama (instruksi di `AGENTS.md`). Manual: `npx skills add https://github.com/Leonxlnx/taste-skill --skill design-taste-frontend -g -y` |

Catatan: skill ini dirancang untuk website company/landing page, bukan layar aplikasi kasir. Pakai hanya saat diminta (mis. halaman invoice publik), bukan default untuk semua halaman.
