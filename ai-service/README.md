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

- **Daftar 21 intent** (`data/intents.json`, dibuat tim DS dari spreadsheet [Daftar Intent Asisten Widi Laundry Coin Gatsu](https://docs.google.com/spreadsheets/d/1NcmFrwfkCObfsNV2P3mGw-Uks8ZCcsSOAJjdBrr84fw/edit) dengan `scripts/konversi_intent.py`). Isinya berasal dari use case UMKM (katalog 5 paket, maks. 8 kg/mesin, alur status, lokasi) dan asumsi tim untuk 9 intent yang belum dikonfirmasi PIC. Daftar lengkap: [`docs/DAFTAR_INTENT.md`](../docs/DAFTAR_INTENT.md). Label di dataset diambil persis dari kunci `intents.json`, tanpa awalan.
- **Keputusan tim 30 Nov 2026:** semua 21 intent aktif; yang mengetik ke asisten adalah **petugas** (sering meneruskan kalimat pelanggan); target 50 contoh per intent dan 60 untuk `luar_layanan`; pertanyaan di luar topik ditolak lewat kelas `luar_layanan` + ambang keyakinan.

### Cara pembuatan

| `penulis` | Jumlah | Keterangan |
|---|---:|---|
| `putu` | 42 | 2 contoh per intent (`contoh_pelanggan`, `contoh_petugas`) dari `intents.json`, ditulis Putu (DS). Dipakai sebagai acuan gaya bahasa. |
| `draf_ai_direview` | 1.018 | Draf disusun dengan bantuan AI (Claude) oleh Ida Bagus (AI), lalu direview lewat `reports/sampel_review.md` dan PR. Label tetap `draf_ai_direview` setelah direview supaya asalnya jelas. |

**Status review:** persetujuan dicatat di PR dataset intent. **Review Putu (DS) masih menunggu persetujuan**; bagian ini diperbarui setelah Putu menyetujui atau meminta koreksi.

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
| | `penulis` | `putu`, `ida_bagus`, atau `draf_ai_direview` (lihat tabel di atas). |
| `data/train.csv`, `data/test.csv` | sama dengan di atas | Hasil `scripts/split_dataset.py`. Jangan diedit manual. |
| `data/luar_topik_uji.csv` | `teks`, `kategori` | 12 pertanyaan di luar topik **khusus uji domain gate (#23)**. Tidak ikut train/test dan tidak mirip dengan dataset (kemiripan tertinggi ±0,4). |
| `data/parafrase_manual.csv` | `teks_a`, `teks_b`, `skor`, `sama` | Hasil review manual pasangan berlabel sama dengan skor TF-IDF 0,50–0,80. Hanya pasangan `sama = ya` yang dikelompokkan; `sama = tidak` dibiarkan bebas. |

### Keseimbangan kelas

Detail per intent, per suara, dan per penulis ada di [`reports/distribusi_kelas.md`](reports/distribusi_kelas.md) (dibuat oleh `scripts/cek_keseimbangan.py`).

- 1.060 baris: 20 intent × 50 + `luar_layanan` 60. Rasio kelas terbesar:terkecil **1,20**.
- Aturan: rasio ≤ 1,5 dianggap seimbang; kalau lebih, kelas kecil ditambah **contoh asli** (bukan oversampling/duplikasi, karena duplikat hanya membuat model menghafal kalimat yang sama). Suara pelanggan/petugas < 30% dalam satu intent juga dianggap timpang.
- Hasil: **tidak perlu penanganan.** Rasio 1,20 dan proporsi suara tepat 60:40 di setiap intent sejak awal, karena jumlah per kelas ditetapkan sebelum data ditulis.
- Untuk pelatihan (#22): metrik utama **macro-F1** karena memperlakukan semua intent setara, dan `class_weight="balanced"` tetap dicoba sebagai pembanding karena `luar_layanan` sedikit lebih besar.

### Pembagian train/test

`scripts/split_dataset.py`:

- `StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=2026)`, satu fold dipakai sebagai test (±20%). Seed 2026 sama dengan seed tim DS.
- **Strata = intent + suara**, sehingga tiap intent 40 train / 10 test (`luar_layanan` 48/12) dan proporsi suara di test tetap 6:4. Dengan strata intent saja, test `cara_pakai_mesin` sempat menjadi 9 pelanggan : 1 petugas.
- **Pencegahan kebocoran parafrase:** dua kalimat dikelompokkan **hanya jika** (1) lolos ambang otomatis, yaitu TF-IDF char n-gram dengan cosine ≥ 0,8, **atau** (2) ditandai `sama = ya` saat review manual di `data/parafrase_manual.csv` (128 dari 212 pasangan yang direview). Pasangan `sama = tidak` (topik sama, kebutuhan informasi berbeda) tidak dikelompokkan. Kelompok bisa berantai (A~B dan B~C membuat A, B, C satu kelompok), lalu tiap kelompok masuk utuh ke train **atau** test. Ambang awal 0,9 diturunkan ke 0,8 karena pasangan 0,80–0,89 masih parafrase jelas (mis. "denda telat ambil ada ga" ~ "apakah ada denda telat ambil").
- `scripts/cek_keseimbangan.py` mengecek ulang secara terpisah: tidak ada kalimat test yang sama persis atau parafrase dekat dengan train (kemiripan tertinggi test→train saat ini 0,68), tidak ada pasangan manual yang menyeberang, dan `luar_topik_uji.csv` tidak mirip train/test.
- Hasil saat ini: **848 train / 212 test.**

### Keterbatasan

- **203 dari 212 contoh test (96%) adalah draf AI** dan hanya 9 tulisan Putu (angka terbaru selalu ada di baris "Penulis" pada `reports/distribusi_kelas.md`). Skor pada test mengukur kemampuan model mengenali gaya kalimat dataset ini, **bukan** kalimat petugas sungguhan. Skor pada pertanyaan nyata kemungkinan lebih rendah.
- Banyak kalimat petugas ditulis sebagai "kembaran" kalimat pelanggan (mis. "pelembut dituang kapan" ~ "kapan pelembut dimasukkan"). Pasangan di atas skor 0,50 sudah dikelompokkan, tetapi kembaran dengan skor < 0,50 mungkin masih terpisah di train dan test, sehingga skor test bisa sedikit optimistis.
- Jawaban 11 intent berstatus asumsi tim (`perlu_konfirmasi = true` di `intents.json`). Ini memengaruhi jawaban, bukan label, tetapi isi pertanyaan bisa bergeser setelah PIC mengonfirmasi.
- Kata bahasa Bali dipakai terbatas dan perlu dicek penutur asli.
- Set luar topik hanya 12 pertanyaan: cukup untuk syarat uji (minimal 10), belum mewakili semua topik di luar layanan.

### Cara menjalankan

Dari folder `ai-service/`:

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python scripts/validasi_dataset.py && python scripts/split_dataset.py && python scripts/cek_keseimbangan.py && python scripts/sampel_review.py
```

Setiap script keluar dengan exit code 1 kalau ada aturan yang gagal. Setelah mengoreksi `data/dataset_intent.csv`, jalankan ulang seluruh baris di atas. Kalau kalimat di `data/parafrase_manual.csv` ikut berubah, perbarui file itu juga; validator akan menolak pasangan yang kalimatnya sudah tidak ada.
