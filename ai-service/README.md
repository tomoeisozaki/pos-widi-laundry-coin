# AI Service — AI

FastAPI + scikit-learn: TF-IDF + klasifikasi intent, domain gate untuk menolak topik di luar laundry, jawaban dari basis pengetahuan (Gemini opsional).

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Target: bandingkan 2 model dengan macro-F1 pada data uji; 10/10 pertanyaan di luar topik ditolak.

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
