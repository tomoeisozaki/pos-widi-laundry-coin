# AI Service — Asisten Widi Laundry Coin

FastAPI + scikit-learn: klasifikasi intent berbasis TF-IDF dari `data/intents.json` (21 intent resmi tim), domain gate dua lapis agar pertanyaan di luar topik laundry ditolak sopan, lalu jawaban diluweskan oleh Google Gemini (`gemini-2.5-flash`) bila `GEMINI_API_KEY` tersedia. Jawaban baku dan status `perlu_konfirmasi` tiap intent diambil dari `data/intents.json`; intent dengan `perlu_konfirmasi: true` selalu diberi catatan asumsi tim. Backend mengirim `store_context` (omzet, transaksi, pelanggan, order aktif) sehingga asisten bisa menjawab pertanyaan analitik dan menyusun laporan dengan angka asli. Tanpa API key, internet, atau saat kuota habis, layanan otomatis memakai basis pengetahuan lokal.

| File | Isi |
|---|---|
| `data/intents.json` | Sumber utama: 21 intent resmi (jawaban baku, contoh pelanggan/petugas, status `perlu_konfirmasi`) |
| `dataset_intent.json` | Sampel `out_of_domain` + variasi kalimat lama dan jawaban lacak nota/SOP kasir |
| `train_and_eval.py` | Latih & bandingkan 2 model (Logistic Regression vs ComplementNB) dari `data/intents.json` + sampel negatif, cetak macro-F1, simpan model terbaik |
| `main.py` | Server FastAPI: `GET /health`, `POST /ask` (domain gate -> TF-IDF -> Gemini opsional) |
| `test_domain_gate.py` | Uji pertanyaan luar topik ditolak, pertanyaan layanan/waktu/analitik dijawab, catatan `perlu_konfirmasi`, dan prompt Gemini memuat jawaban baku |
| `intent_model.joblib` | Hasil latihan (dibuat oleh `train_and_eval.py`) |
| `.env.example` | Contoh konfigurasi `GEMINI_API_KEY` dan `GEMINI_MODEL` |

## Cara menjalankan

Butuh Python 3.10–3.12.

```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# Linux / macOS
# source .venv/bin/activate

pip install -r requirements.txt
python train_and_eval.py          # sekali saja: latih model + simpan intent_model.joblib
Copy-Item .env.example .env      # isi GEMINI_API_KEY (opsional)
uvicorn main:app --host 0.0.0.0 --port 8000
```

`GEMINI_API_KEY` boleh dikosongkan: asisten tetap menjawab dari basis pengetahuan lokal. Dapatkan key gratis di Google AI Studio, lalu isi `GEMINI_API_KEY` di `ai-service/.env` (`GEMINI_MODEL` default `gemini-2.5-flash`).

Cek cepat setelah server hidup:

```bash
curl http://localhost:8000/health

curl -X POST http://localhost:8000/ask \
  -H "Content-Type: application/json" \
  -H "X-Internal-Key: <INTERNAL_AI_KEY>" \
  -d "{\"question\": \"Berapa harga cuci kering per mesin?\"}"
```

`/health` tetap publik untuk health check. Bila `INTERNAL_AI_KEY` di `ai-service/.env` diisi, `/ask` menolak permintaan tanpa header `X-Internal-Key` yang cocok dengan `401` — header ini dikirim otomatis oleh backend. CORS dibatasi ke `AI_ALLOWED_ORIGINS` (default hanya localhost:5173 dan localhost:8501), tidak lagi `*`.

Contoh respons:

```json
{
  "available": true,
  "in_domain": true,
  "intent": "tarif",
  "confidence": 0.71,
  "answer": "Tarif Widi Laundry Coin Gatsu (per mesin, maksimal 8 kg): ..."
}
```

Pertanyaan di luar topik mengembalikan `in_domain: false`, `intent: "out_of_domain"`, dan jawaban penolakan yang sopan.

## Domain gate

1. **Sapaan** — "halo", "hai", "selamat pagi", "assalamualaikum" diterima dan dijawab ramah tanpa memanggil Gemini (hemat kuota).
2. **Analitik** — pertanyaan jumlah pelanggan, omzet/pendapatan, transaksi, order aktif, karyawan, dan permintaan laporan/rekap selalu lolos karena dijawab dari `store_context` yang dikirim backend, bukan dari model TF-IDF.
3. **Kata kunci** — pertanyaan layanan harus memuat kata seputar laundry (cuci, mesin, tarif, jam, alamat, bayar, dan sejenisnya).
4. **Model intent** — hasil klasifikasi tidak boleh `out_of_domain` dan probabilitas keyakinan minimal `0.28`.

Jika salah satu lapis gagal, server membalas penolakan ramah, bukan jawaban asal. Pertanyaan tentang **lacak nota** dan **SOP kasir** dicek lebih dulu agar tidak tertelan aturan analitik ("SOP kasir" memuat kata "kasir"). `test_domain_gate.py` memverifikasi 10 pertanyaan luar topik ditolak semua, sapaan diterima, pertanyaan analitik memakai angka `store_context`, dan pertanyaan layanan tetap terjawab:

```bash
python test_domain_gate.py
```

## Gemini (opsional)

Setelah lolos domain gate, `POST /ask` mengirim pertanyaan + konteks data toko ke `gemini-2.5-flash` lewat REST API. `systemInstruction` memuat waktu aktual WITA, jawaban baku resmi dari intent yang cocok di `data/intents.json` beserta status `perlu_konfirmasi`-nya, dan — bila body berisi `store_context` — ringkasan angka aktual (pelanggan terdaftar, omzet/transaksi/status bayar/metode bayar hari ini, 7 hari, bulan ini, layanan terlaris, order aktif, jumlah karyawan). Bila `perlu_konfirmasi: true`, jawaban Gemini tetap diberi catatan untuk memastikan ke petugas/kasir.

Pertanyaan di luar topik ditolak sebelum API dipanggil sehingga kuota tidak terbuang. Jika key kosong, internet mati, timeout 6 detik, atau kuota habis, respons otomatis memakai jawaban lokal: untuk pertanyaan analitik isinya ringkasan `store_context` yang sama, untuk pertanyaan layanan memakai jawaban baku `data/intents.json` (plus catatan `perlu_konfirmasi` bila berlaku). Endpoint tidak pernah error karena Gemini.

## Evaluasi model

`train_and_eval.py` menyusun data latih dari `contoh_pelanggan` dan `contoh_petugas` tiap intent di `data/intents.json`, ditambah sampel `out_of_domain` dan variasi kalimat dari `dataset_intent.json`. Split 70/30 (`random_state=42`, stratify) dipakai untuk melaporkan macro-F1 kedua model; model dengan macro-F1 tertinggi dilatih ulang pada seluruh dataset dan disimpan bersama nilai evaluasinya (`model_name`, `macro_f1`), yang ditampilkan lagi di `GET /health`. Karena 21 intent resmi rata-rata baru punya 2 contoh, macro-F1 uji masih rendah (Logistic Regression ≈ 0.19); memperbanyak contoh per intent di spreadsheet akan menaikkannya.

Dataset memuat seluruh sampel dari panduan proyek ditambah variasi bahasa sehari-hari, termasuk pertanyaan luar topik yang mengandung kata seperti "harga", "jam", atau "mesin" agar gate tidak mudah tertipu.

## Integrasi dengan backend

Backend kasir memanggil `POST {AI_SERVICE_URL}/ask` dengan body `{ "question": "...", "store_context": { ... } }` (default `http://localhost:8000`). `store_context` dihitung backend dari store aktif (Supabase atau `db.json`) lewat `backend/src/services/storeContext.js`. Backend menunggu maksimal 8 detik; bila layanan ini mati atau lambat, backend otomatis memakai jawaban basis pengetahuan lokal (termasuk rekap omzet/pelanggan dari `store_context`) sehingga transaksi kasir tidak terganggu.

> Catatan: jawaban tarif pada `knowledge_base` mengikuti tarif bawaan aplikasi. Perbarui teksnya bila owner mengubah harga di menu Pengaturan.
