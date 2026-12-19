# AI Service — Asisten Widi Laundry Coin

## Masalah dan pengguna sasaran

Asisten Widi Laundry Coin Gatsu membantu petugas dan kasir menjawab pertanyaan berulang tentang tarif, kapasitas mesin, jam buka, dan ketentuan layanan. Sebelum ada asisten, pelanggan bertanya langsung ke petugas, lalu petugas menjawab secara manual sesuai informasi toko. Di aplikasi kasir, petugas bisa mengetik pertanyaan pelanggan dan mendapat jawaban baku. Owner juga dapat meminta ringkasan transaksi dan operasional dari data toko.

Model TF-IDF mengklasifikasikan pertanyaan ke 21 intent yang disusun bersama tim DS. Domain gate menolak topik di luar cakupan. Fitur generatif Gemini menyusun ulang jawaban baku supaya lebih alami dan membantu owner merangkum angka yang dikirim backend. Jawaban dengan `perlu_konfirmasi: true` tetap disertai catatan untuk memastikan informasi ke petugas. Jika Gemini gagal atau key kosong, asisten memakai jawaban dari basis pengetahuan lokal.

| File | Isi |
|---|---|
| `data/intents.json` | Sumber utama: 21 intent resmi (jawaban baku, contoh pelanggan/petugas, status `perlu_konfirmasi`) |
| `dataset_intent.json`, `knowledge.py` | Aturan bisnis efektif dan basis pengetahuan lacak nota/SOP |
| `train_and_eval.py` | Bandingkan Logistic Regression dan ComplementNB pada split yang sudah direview, lalu simpan model pilihan |
| `main.py` | Server FastAPI: `GET /health`, `POST /ask` (domain gate -> TF-IDF -> Gemini opsional) |
| `test_domain_gate.py` | Uji pertanyaan luar topik ditolak, pertanyaan layanan/waktu/analitik dijawab, catatan `perlu_konfirmasi`, dan prompt Gemini memuat jawaban baku |
| `intent_model.joblib` | Hasil latihan (dibuat oleh `train_and_eval.py`) |
| `retrieval.py` | Embedding lokal dan indeks FAISS untuk RAG |
| `train_sentiment.py`, `sentiment_model.joblib`, `data/sentiment.csv` | Model tambahan klasifikasi ulasan dan dataset sintetis |
| `.env.example` | Contoh konfigurasi `GEMINI_API_KEY` dan `GEMINI_MODEL` |

## Cara menjalankan

Pengujian integrasi memakai Python 3.12.

```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# Linux / macOS
# source .venv/bin/activate

pip install -r requirements.txt
python train_and_eval.py          # sekali saja: latih model + simpan intent_model.joblib
python train_sentiment.py          # sekali saja: latih model sentimen tambahan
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

`/health`, `/docs`, dan `/openapi.json` dapat dibuka untuk pemeriksaan dan dokumentasi. Bila `INTERNAL_AI_KEY` diisi, `/ask` dan `/predict-sentiment` memerlukan header `X-Internal-Key` yang cocok dan mengembalikan `401` jika tidak valid. Untuk pengujian Swagger, buka `/docs`, klik **Authorize**, lalu masukkan kunci internal di sesi yang berwenang. Backend mengirim header tersebut otomatis. CORS dibatasi ke `AI_ALLOWED_ORIGINS` (default origin lokal).

Contoh respons:

```json
{
  "available": true,
  "in_domain": true,
  "intent": "harga_layanan",
  "confidence": 0.71,
  "answer": "Tarif Widi Laundry Coin Gatsu (per mesin, maksimal 8 kg): ..."
}
```

Pertanyaan di luar topik mengembalikan `in_domain: false`, `intent: "out_of_domain"`, dan jawaban penolakan yang sopan.

## Domain gate

1. **Sapaan dan tanggapan singkat.** Pesan seperti “halo”, “oke”, “mantap”, “terima kasih”, dan “oke terima kasih” mendapat balasan Gemini seputar Widi Laundry Coin Gatsu jika tersedia, dengan balasan lokal sebagai cadangan. Pesan yang juga berisi pertanyaan tetap diperiksa oleh domain gate.
2. **Analitik** — pertanyaan tentang metrik toko memakai ringkasan `store_context`. Frasa waktu seperti “hari ini” perlu disertai topik analitik.
3. **Konteks layanan** — pertanyaan tarif, lokasi, dan durasi perlu merujuk pada layanan. Pertanyaan langsung tentang jam, hari, atau tanggal dijawab memakai waktu WITA.
4. **Model intent** — prediksi `luar_layanan` ditolak dan dikirim sebagai `out_of_domain` melalui API. Pertanyaan layanan umumnya memerlukan keyakinan minimal `0.28`. Pertanyaan eksplisit tentang metode pembayaran tetap bisa dijawab jika model mengenali intent tersebut.

Lacak nota dan SOP kasir ditangani sebelum klasifikasi. Suite otomatis lulus **19/19 tes** pada 18 Desember 2026. Domain gate menolak **12/12 pertanyaan luar topik** dari [`data/luar_topik_uji.csv`](data/luar_topik_uji.csv), yang disimpan terpisah dari data latih dan data uji model. Backend juga lulus 12/12 pertanyaan tersebut saat AI offline. Tes mencakup sapaan, tanggapan singkat, penggunaan angka dari `store_context`, retrieval, sentimen, Swagger, serta simulasi timeout dan kuota Gemini.

```bash
python test_domain_gate.py
```

## Gemini (opsional)

Setelah lolos domain gate, `POST /ask` dapat mengirim pertanyaan dan konteks data toko ke model yang ditetapkan oleh `GEMINI_MODEL` lewat REST API. `systemInstruction` memuat waktu aktual WITA, jawaban baku resmi dari intent yang cocok di `data/intents.json` beserta status `perlu_konfirmasi`-nya, dan — bila body berisi `store_context` — ringkasan angka aktual (pelanggan terdaftar, omzet/transaksi/status bayar/metode bayar hari ini, 7 hari, bulan ini, layanan terlaris, order aktif, jumlah karyawan). Bila `perlu_konfirmasi: true`, jawaban Gemini tetap diberi catatan untuk memastikan ke petugas/kasir.

Pertanyaan di luar topik ditolak sebelum API dipanggil. Gemini menerima angka agregat dari konteks backend untuk pertanyaan layanan dan analitik. Untuk sapaan dan tanggapan singkat, prompt Gemini hanya memuat instruksi membalas dalam konteks Widi Laundry, tanpa ringkasan data toko. Daftar nama pelanggan hanya tersedia untuk jawaban lokal. Jika key kosong atau permintaan ke Gemini gagal, layanan memakai jawaban lokal yang sesuai dengan intent dan catatan konfirmasi bila diperlukan.

### RAG dan prompt terstruktur

Setelah pertanyaan lolos domain gate, `retrieval.py` mengubah pertanyaan menjadi embedding 32 dimensi memakai TF-IDF karakter dan latent semantic analysis (`TruncatedSVD`) yang dilatih dari `data/train.csv` serta jawaban resmi. Dokumen yang diindeks adalah jawaban bisnis efektif yang dimuat oleh `knowledge.py`, tanpa data transaksi atau pelanggan. FAISS `IndexFlatIP` menyimpan vektor yang dinormalisasi dan mencari maksimal tiga dokumen dengan skor cosine positif. Dokumen yang ditemukan masuk ke prompt Gemini dengan label intent dan catatan konfirmasi bila berlaku. Prompt juga memberikan contoh jawaban layanan dan penolakan luar topik dalam gaya bahasa toko. Jawaban baku kelas yang dipilih tetap menjadi rujukan utama.

Indeks berisi 22 dokumen dan dibangun ulang ketika FastAPI dimulai. Model embedding lokal tidak memerlukan panggilan API tambahan. Pembelajaran embedding memakai data latih tanpa data uji. Pada 18 Desember, satu pengujian pertanyaan tarif sintetis "Berapa tarif cuci dan kering per mesin?" melalui FastAPI lokal dengan Gemini menghasilkan `in_domain: true`, intent `harga_layanan`, sumber `gemini`, dan jawaban memuat Rp20.000. [Referensi pencarian cosine FAISS](https://github.com/facebookresearch/faiss/wiki/MetricType-and-distances)

## Model sentimen ulasan (tambahan)

`data/sentiment.csv` berisi 76 ulasan sintetis yang disusun dengan bantuan AI khusus untuk simulasi laundry (60 latih dan 16 uji disisihkan, masing-masing seimbang). Model TF-IDF karakter (3–5 gram) dan Logistic Regression mengelompokkan ulasan menjadi `positif` atau `negatif`. Reproduksi dengan `python train_sentiment.py`.

Kamus data:

| Kolom | Isi |
|---|---|
| `split` | `train` atau `test`, bagian data yang ditentukan sebelum pelatihan |
| `sentiment` | Label `positif` atau `negatif` |
| `text` | Ulasan layanan laundry yang dibuat untuk simulasi |

| Model | Macro-F1 uji sintetis | Akurasi | Contoh uji |
|---|---:|---:|---:|
| Logistic Regression sentimen | 0,7460 | 0,7500 | 16 |

Ulasan sintetis belum merepresentasikan ragam bahasa pelanggan nyata dan jumlah data uji kecil. Keyakinan model adalah probabilitas klasifikasi, belum dikalibrasi pada data nyata. Data latihan tidak berisi ulasan pelanggan asli.

`POST /predict-sentiment` menerima `{ "text": "Cucian bersih dan wangi." }` (maksimal 500 karakter) dan mengembalikan `sentiment` serta `confidence`. Owner dapat mencobanya di menu Laporan melalui backend. Inferensi berlangsung lokal tanpa mengirim ulasan ke Gemini. Backend menyimpan metadata keputusan di `ai_inferences`.

## Evaluasi model

Kedua model menggunakan pipeline yang mengubah teks ke huruf kecil, memecahnya menjadi token, dan membuat fitur TF-IDF dari satu kata dan pasangan kata (unigram dan bigram). `train_and_eval.py` memasang vectorizer pada bagian latih setiap fold. Lima fold di `data/train.csv` menjaga agar setiap kelompok parafrase berada di sisi yang sama.

| Model | Macro-F1 cross-validation | Macro-F1 uji sintetis |
|---|---:|---:|
| Logistic Regression (`C=10`) | **0,6452** | **0,6302** |
| ComplementNB | 0,5976 | 0,6111 |

Tim memilih Logistic Regression karena macro-F1 cross-validation pada bagian latih lebih tinggi. Macro-F1 memberi bobot yang sama pada setiap intent. Model pilihan dilatih pada seluruh bagian latih dan disimpan bersama skor uji dari `data/test.csv`. `GET /health` menampilkan keduanya. [Rincian evaluasi dan keterbatasan](../docs/LAPORAN_ANALISIS.md#3-evaluasi-model-klasifikasi-intent-asisten-ai)

Pada lima fold latih yang sama, menaikkan `C` dari `1` ke `10` meningkatkan macro-F1 cross-validation dari **0,6161** menjadi **0,6452**. Pengukuran dampak `C` memakai `data/train.csv`.

## Integrasi dengan backend

Backend kasir memanggil `POST {AI_SERVICE_URL}/ask` dengan body `{ "question": "...", "store_context": { ... } }` (default `http://localhost:8000`). `store_context` dihitung backend dari store aktif (Supabase atau `db.json`) lewat `backend/src/services/storeContext.js`. Backend menunggu maksimal 8 detik; bila layanan ini mati atau lambat, backend otomatis memakai jawaban basis pengetahuan lokal (termasuk rekap omzet/pelanggan dari `store_context`) sehingga transaksi kasir tidak terganggu.

Pada 17 Desember 2026, endpoint [health check Render](https://pos-widi-laundry-coin-rggf.onrender.com/health) mengembalikan `status: ok`, `selected_model: LogisticRegression`, `eval_macro_f1: 0.6302`, dan `gemini_configured: true` dengan model `gemini-3.5-flash-lite`. Untuk menguji integrasi online, kirim pertanyaan tarif dari web kasir dan periksa respons `POST /api/v1/assistant`. Nilai `data.ai_online: true` menunjukkan backend menerima jawaban dari FastAPI. Nilai `data.source: gemini` menunjukkan Gemini menghasilkan jawaban.

Bukti pengujian deployment dicatat di [rencana dan hasil uji](../docs/TEST_PLAN.md#uji-deployment-asisten-17-desember-2026).

> Jawaban tarif, jenis layanan, serta sabun dan pelembut memakai aturan kasir terkini di `dataset_intent.json`. Panduan petugas mencatat cara transaksi baru. Tarif di asisten mengikuti tarif bawaan aplikasi dan perlu diperbarui bila Owner mengubah harga.

## Rujukan API dan library

| Kebutuhan | Rujukan |
|---|---|
| Fitur generatif | [Google Gemini API](https://ai.google.dev/gemini-api/docs) |
| REST API, server, dan validasi payload | [FastAPI](https://fastapi.tiangolo.com/), [Uvicorn](https://pypi.org/project/uvicorn/), [Pydantic](https://docs.pydantic.dev/latest/) |
| Preprocessing, pelatihan, evaluasi, dan artefak model | [scikit-learn](https://scikit-learn.org/stable/), [Joblib](https://joblib.readthedocs.io/en/latest/) |
| Vector database RAG | [FAISS](https://github.com/facebookresearch/faiss) |
| Permintaan HTTP dan konfigurasi lokal | [HTTPX](https://www.python-httpx.org/), [python-dotenv](https://bbc2.github.io/python-dotenv/) |
| Pengolahan CSV dan konversi spreadsheet sumber | [pandas](https://pandas.pydata.org/docs/), [openpyxl](https://openpyxl.readthedocs.io/en/stable/) |

## Dataset intent

> **Semua data di bagian ini sintetis.** Kalimatnya dibuat tim (sebagian besar disusun dengan bantuan AI lalu direview manusia), bukan percakapan asli pelanggan atau data operasional Widi Laundry Coin Gatsu, dan tidak berisi data pelanggan asli. Nama dan nomor order di dalamnya fiktif.

### Sumber

- **Daftar 21 intent** (`data/intents.json`, dibuat tim DS dari spreadsheet [Daftar Intent Asisten Widi Laundry Coin Gatsu](https://docs.google.com/spreadsheets/d/1NcmFrwfkCObfsNV2P3mGw-Uks8ZCcsSOAJjdBrr84fw/edit) dengan `scripts/konversi_intent.py`). Isinya berasal dari use case UMKM (katalog 5 paket, maks. 8 kg/mesin, alur status, lokasi). Ada 11 intent yang jawabannya memuat asumsi tim dan perlu konfirmasi PIC, terdiri dari 9 `asumsi_tim` dan 2 `use_case+asumsi_tim`. Daftar lengkap ada di [`docs/DAFTAR_INTENT.md`](../docs/DAFTAR_INTENT.md). Label di dataset diambil persis dari kunci `intents.json`, tanpa awalan.
- **Keputusan tim 30 Nov 2026:** semua 21 intent aktif; yang mengetik ke asisten adalah **petugas** (sering meneruskan kalimat pelanggan); target 50 contoh per intent dan 60 untuk `luar_layanan`; pertanyaan di luar topik ditolak lewat kelas `luar_layanan` + ambang keyakinan.

### Cara pembuatan

| `penulis` | Jumlah | Keterangan |
|---|---:|---|
| `putu` | 42 | 2 contoh per intent (`contoh_pelanggan`, `contoh_petugas`) dari `intents.json`, ditulis Putu (DS). Dipakai sebagai acuan gaya bahasa. |
| `draf_ai_direview` | 1.018 | Draf disusun dengan bantuan AI (Claude) oleh Ida Bagus (AI), lalu direview lewat `reports/sampel_review.md` dan PR. Label tetap `draf_ai_direview` setelah direview supaya asalnya jelas. |

**Status review.** Putu (DS) sudah mereview sampel dan menjalankan pipeline di Windows. Tindak lanjutnya mencakup perbaikan contoh yang ambigu, dua kalimat berbahasa Bali, dan pengelompokan parafrase. Persetujuan akhir dicatat di [PR #9](https://github.com/tomoeisozaki/pos-widi-laundry-coin/pull/9).

Aturan isi:

- Gaya chat santai khas Denpasar: singkatan (`brp`, `gmn`, `udh`, `kak`, `bli`, `mbok`), tanpa tanda baca, sedikit bahasa Bali halus (`nggih`, `tiyang`, `wenten`), angka dalam berbagai bentuk (`11 kilo`, `13,5 kg`, `dua mesin`).
- Panjang 2–25 kata dan susunan bervariasi; tidak memakai template yang hanya mengganti satu kata.
- Contoh yang mirip antar-intent sengaja dimasukkan agar batasnya jelas, misalnya `harga_layanan` (harga paket) vs `perkiraan_tagihan` (total untuk berat tertentu) vs `kapasitas_mesin` (muat/berapa mesin), dan `layanan_lain` (layanan yang tidak ada **di toko ini**, mis. "terima laundry kiloan ga") vs `luar_layanan` (topik atau usaha lain, mis. "laundry kiloan terdekat di renon").
- `luar_layanan` berisi topik di sekitar konteks nyata toko: RS Puri Bunda, parkir, makanan, ojek, cuaca, politik, permintaan umum ke chatbot, dan laundry lain.

### Kamus data

| File | Kolom | Isi |
|---|---|---|
| `data/dataset_intent.csv` | `teks` | Kalimat yang diketik ke asisten (huruf kecil, gaya chat). |
| | `intent` | Salah satu dari 21 kunci `intents.json`. |
| | `suara` | `pelanggan` = kalimat pelanggan yang diteruskan petugas; `petugas` = ringkasan/perintah petugas. Target 60:40 per intent. |
| | `penulis` | Dataset saat ini berisi `putu` dan `draf_ai_direview`. |
| `data/train.csv`, `data/test.csv` | sama dengan di atas | Hasil `scripts/split_dataset.py`. Jangan diedit manual. |
| `data/luar_topik_uji.csv` | `teks`, `kategori` | 12 pertanyaan di luar topik **khusus uji domain gate (#23)**. Tidak ikut train/test dan tidak mirip dengan dataset (kemiripan tertinggi ±0,4). |
| `data/parafrase_manual.csv` | `teks_a`, `teks_b`, `skor`, `sama` | Hasil review manual pasangan berlabel sama, dengan skor TF-IDF saat pasangan ditinjau. `sama = ya` mengikat kedua frasa ke kelompok yang sama. |

### Keseimbangan kelas

Detail per intent, per suara, dan per penulis ada di [`reports/distribusi_kelas.md`](reports/distribusi_kelas.md) (dibuat oleh `scripts/cek_keseimbangan.py`).

- 1.060 baris: 20 intent × 50 + `luar_layanan` 60. Rasio kelas terbesar:terkecil **1,20**.
- Aturan: rasio ≤ 1,5 dianggap seimbang; kalau lebih, kelas kecil ditambah **contoh asli** (bukan oversampling/duplikasi, karena duplikat hanya membuat model menghafal kalimat yang sama). Suara pelanggan/petugas < 30% dalam satu intent juga dianggap timpang.
- Hasil: **tidak perlu penanganan.** Rasio 1,20 dan proporsi suara tepat 60:40 di setiap intent sejak awal, karena jumlah per kelas ditetapkan sebelum data ditulis.
- Evaluasi model memakai **macro-F1** agar setiap intent mendapat bobot yang sama meski jumlah contoh sedikit berbeda.

### Pembagian train/test

`scripts/split_dataset.py`:

- `StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=2026)`, satu fold dipakai sebagai test (±20%). Seed 2026 sama dengan seed tim DS.
- **Strata = intent + suara.** Mayoritas intent mendapat 40 contoh train dan 10 contoh test dengan proporsi suara 6:4 di test. `luar_layanan` mendapat 47 contoh train dan 13 contoh test (8 pelanggan, 5 petugas).
- **Pencegahan kebocoran parafrase.** Dua kalimat terhubung jika skor cosine TF-IDF char n-gram ≥ 0,8 atau pasangan ditandai `sama = ya` saat review manual di `data/parafrase_manual.csv`. Jika A terhubung ke B dan B ke C, ketiganya masuk satu kelompok. Setiap kelompok masuk utuh ke salah satu split.
- `scripts/cek_keseimbangan.py` memeriksa kecocokan persis dan kemiripan antara train, test, dan `luar_topik_uji.csv`, serta memastikan pasangan hasil review manual berada di satu sisi.
- Split saat ini berisi **847 train / 213 test**. Rincian pemeriksaan ada di [`reports/distribusi_kelas.md`](reports/distribusi_kelas.md).

### Keterbatasan

- **204 dari 213 contoh test (96%) adalah draf AI** dan 9 lainnya tulisan Putu. Skor test mengukur performa pada dataset sintetis ini. Skor pada pertanyaan nyata kemungkinan lebih rendah.
- Sebagian kalimat petugas adalah parafrase kalimat pelanggan. Pasangan yang lolos ambang otomatis atau ditandai `sama = ya` sudah dikelompokkan. Kemiripan yang luput dari kedua pemeriksaan itu bisa membuat skor test terlalu optimistis.
- Jawaban 11 intent masih memerlukan konfirmasi PIC (`perlu_konfirmasi = true` di `intents.json`). Isi pertanyaan bisa bergeser setelah PIC mengonfirmasi jawabannya.
- Contoh berbahasa Bali terbatas. Putu meninjau pemakaiannya dan dua contoh disesuaikan berdasarkan review tersebut.
- Set luar topik hanya 12 pertanyaan: cukup untuk syarat uji (minimal 10), belum mewakili semua topik di luar layanan.

### Cara menjalankan

Dari folder `ai-service/`:

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python scripts/validasi_dataset.py && python scripts/split_dataset.py && python scripts/cek_keseimbangan.py && python scripts/sampel_review.py
```

Di Windows PowerShell, buat dan aktifkan lingkungan virtual dengan perintah berikut, lalu jalankan instalasi dan keempat skrip di atas satu per satu.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Setiap script keluar dengan exit code 1 kalau ada aturan yang gagal. Setelah mengoreksi `data/dataset_intent.csv`, jalankan ulang seluruh baris di atas. Kalau kalimat di `data/parafrase_manual.csv` ikut berubah, perbarui file itu juga; validator akan menolak pasangan yang kalimatnya sudah tidak ada.
