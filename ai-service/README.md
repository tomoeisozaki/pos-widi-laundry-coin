# AI Service — Asisten Widi Laundry Coin

FastAPI + scikit-learn: klasifikasi intent berbasis TF-IDF dari `data/intents.json` (21 intent resmi tim), domain gate dua lapis agar pertanyaan di luar topik laundry ditolak sopan, lalu jawaban diluweskan oleh Google Gemini (`gemini-2.5-flash`) bila `GEMINI_API_KEY` tersedia. Jawaban baku dan status `perlu_konfirmasi` tiap intent diambil dari `data/intents.json`; intent dengan `perlu_konfirmasi: true` selalu diberi catatan asumsi tim. Backend mengirim `store_context` (omzet, transaksi, pelanggan, order aktif) sehingga asisten bisa menjawab pertanyaan analitik dan menyusun laporan dengan angka asli. Tanpa API key, internet, atau saat kuota habis, layanan otomatis memakai basis pengetahuan lokal.

| File | Isi |
|---|---|
| `data/intents.json` | Sumber utama: 21 intent resmi (jawaban baku, contoh pelanggan/petugas, status `perlu_konfirmasi`) |
| `dataset_intent.json` | Basis pengetahuan lama untuk lacak nota dan SOP kasir |
| `train_and_eval.py` | Bandingkan Logistic Regression dan ComplementNB pada split yang sudah direview, lalu simpan model pilihan |
| `main.py` | Server FastAPI: `GET /health`, `POST /ask` (domain gate -> TF-IDF -> Gemini opsional) |
| `test_domain_gate.py` | Uji pertanyaan luar topik ditolak, pertanyaan layanan/waktu/analitik dijawab, catatan `perlu_konfirmasi`, dan prompt Gemini memuat jawaban baku |
| `intent_model.joblib` | Hasil latihan (dibuat oleh `train_and_eval.py`) |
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
  "intent": "harga_layanan",
  "confidence": 0.71,
  "answer": "Tarif Widi Laundry Coin Gatsu (per mesin, maksimal 8 kg): ..."
}
```

Pertanyaan di luar topik mengembalikan `in_domain: false`, `intent: "out_of_domain"`, dan jawaban penolakan yang sopan.

## Domain gate

1. **Sapaan dan tanggapan singkat.** Pesan seperti “halo”, “oke”, “mantap”, dan “terima kasih” mendapat balasan lokal seputar Widi Laundry Coin Gatsu. Pesan yang juga berisi pertanyaan tetap diperiksa oleh domain gate.
2. **Analitik** — pertanyaan tentang metrik toko memakai ringkasan `store_context`. Frasa waktu seperti “hari ini” perlu disertai topik analitik.
3. **Konteks layanan** — pertanyaan tarif, lokasi, dan durasi perlu merujuk pada layanan. Pertanyaan langsung tentang jam, hari, atau tanggal dijawab memakai waktu WITA.
4. **Model intent** — prediksi `luar_layanan` ditolak dan dikirim sebagai `out_of_domain` melalui API. Pertanyaan layanan umumnya memerlukan keyakinan minimal `0.28`. Pertanyaan eksplisit tentang metode pembayaran tetap bisa dijawab jika model mengenali intent tersebut.

Lacak nota dan SOP kasir ditangani sebelum klasifikasi. Pengujian mencakup 12 pertanyaan luar topik dari `data/luar_topik_uji.csv`, sapaan, pertanyaan layanan, dan penggunaan angka dari `store_context`.

```bash
python test_domain_gate.py
```

## Gemini (opsional)

Setelah lolos domain gate, `POST /ask` mengirim pertanyaan + konteks data toko ke `gemini-2.5-flash` lewat REST API. `systemInstruction` memuat waktu aktual WITA, jawaban baku resmi dari intent yang cocok di `data/intents.json` beserta status `perlu_konfirmasi`-nya, dan — bila body berisi `store_context` — ringkasan angka aktual (pelanggan terdaftar, omzet/transaksi/status bayar/metode bayar hari ini, 7 hari, bulan ini, layanan terlaris, order aktif, jumlah karyawan). Bila `perlu_konfirmasi: true`, jawaban Gemini tetap diberi catatan untuk memastikan ke petugas/kasir.

Pertanyaan di luar topik ditolak sebelum API dipanggil. Gemini menerima angka agregat dari konteks backend. Daftar nama pelanggan hanya tersedia untuk jawaban lokal. Jika key kosong atau permintaan ke Gemini gagal, layanan memakai ringkasan lokal untuk analitik dan jawaban baku `data/intents.json` beserta catatan konfirmasi untuk pertanyaan layanan.

## Evaluasi model

`train_and_eval.py` membandingkan kedua model memakai lima fold di `data/train.csv`. Pembagian fold mempertahankan kelompok parafrase. Model dengan macro-F1 cross-validation tertinggi dilatih pada seluruh bagian latih dan disimpan bersama macro-F1 dari `data/test.csv`. `GET /health` menampilkan model pilihan dan skor uji sintetisnya. `data/luar_topik_uji.csv` dikhususkan untuk pengujian domain gate.

## Integrasi dengan backend

Backend kasir memanggil `POST {AI_SERVICE_URL}/ask` dengan body `{ "question": "...", "store_context": { ... } }` (default `http://localhost:8000`). `store_context` dihitung backend dari store aktif (Supabase atau `db.json`) lewat `backend/src/services/storeContext.js`. Backend menunggu maksimal 8 detik; bila layanan ini mati atau lambat, backend otomatis memakai jawaban basis pengetahuan lokal (termasuk rekap omzet/pelanggan dari `store_context`) sehingga transaksi kasir tidak terganggu.

> Catatan: jawaban tarif pada `knowledge_base` mengikuti tarif bawaan aplikasi. Perbarui teksnya bila owner mengubah harga di menu Pengaturan.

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
- Untuk pelatihan (#22): metrik utama **macro-F1** karena memperlakukan semua intent setara, dan `class_weight="balanced"` tetap dicoba sebagai pembanding karena `luar_layanan` sedikit lebih besar.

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
