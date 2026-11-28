# POS Widi Laundry Coin Gatsu

Sistem pencatatan transaksi dan pemberitahuan status cucian — Capstone Asah 2026, tim **A26-CS158**.

## Struktur

| Folder | Isi | Role |
|---|---|---|
| [`frontend/`](frontend/) | Web kasir & owner (Vite + Bootstrap 5) | FS |
| [`backend/`](backend/) | REST API `/api/v1` (Express + Joi) | FS |
| [`ai-service/`](ai-service/) | Klasifikasi intent + domain gate (FastAPI + scikit-learn) | AI |
| [`data-science/`](data-science/) | Data sintetis, EDA, dashboard Streamlit, forecast | DS |
| [`docs/`](docs/) | Kontrak API, rencana uji, panduan petugas, laporan analisis | Semua |

## Menjalankan lokal

Lihat README di tiap folder. Urutan: `backend` → `ai-service` → `frontend` → `data-science`.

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
