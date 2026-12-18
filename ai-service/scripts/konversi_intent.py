"""
konversi_intent.py - Mengubah spreadsheet "Daftar Intent" menjadi file yang dipakai repo.

Cara pakai (dari folder akar repo):
    python ai-service/scripts/konversi_intent.py "C:/Users/.../Downloads/Daftar Intent.xlsx"

Masukan : file .xlsx (unduhan Google Sheets) atau .csv (unduhan tab "Daftar Intent")
Keluaran: ai-service/data/intents.json   -> dibaca kode (model, layanan AI, backend)
          docs/DAFTAR_INTENT.md          -> dibaca tim dan asesor
"""
import csv
import json
import re
import sys
from datetime import date
from pathlib import Path

import pandas as pd

AKAR_REPO = Path(__file__).resolve().parents[2]          # ai-service/scripts/ -> akar repo
FILE_JSON = AKAR_REPO / "ai-service" / "data" / "intents.json"
FILE_MD = AKAR_REPO / "docs" / "DAFTAR_INTENT.md"

# Nama judul kolom di spreadsheet -> nama kunci di JSON
KOLOM_WAJIB = {
    "Intent": "intent",
    "Kelompok": "kelompok",
    "Status jawaban": "status_teks",
    "Jenis jawaban": "jenis_jawaban",
    "Bahan jawaban": "jawaban",
}
KOLOM_OPSIONAL = {
    "Maksud pertanyaan": "maksud",
    "Pembeda dari intent lain": "pembeda",
    "Dasar di use case / tahap proses bisnis": "dasar",
    "Contoh (pelanggan)": "contoh_pelanggan",
    "Contoh (petugas)": "contoh_petugas",
    "Bagian asumsi": "bagian_asumsi",
}
INTENT_WAJIB_ADA = {"alihkan_petugas", "luar_layanan"}     # pengaman asisten
LINK_SPREADSHEET = ("https://docs.google.com/spreadsheets/d/"
                    "1NcmFrwfkCObfsNV2P3mGw-Uks8ZCcsSOAJjdBrr84fw/edit")   # sumber utama


def baca_tabel(path: Path) -> pd.DataFrame:
    """Membaca file lalu mencari baris judul (baris yang berisi sel 'Intent')."""
    if path.suffix.lower() == ".xlsx":
        mentah = pd.read_excel(path, sheet_name="Daftar Intent", header=None, dtype=str)
    elif path.suffix.lower() == ".csv":
        with open(path, encoding="utf-8-sig", newline="") as f:
            baris = list(csv.reader(f))                         # aman untuk baris yang panjangnya beda
        lebar = max(len(b) for b in baris)
        mentah = pd.DataFrame([b + [""] * (lebar - len(b)) for b in baris], dtype=str)
    else:
        sys.exit("GAGAL: file harus .xlsx atau .csv")
    mentah = mentah.fillna("")
    baris_judul = mentah.index[mentah.apply(lambda r: "Intent" in r.str.strip().tolist(), axis=1)]
    if len(baris_judul) == 0:
        sys.exit("GAGAL: tidak menemukan baris judul yang berisi kolom 'Intent'")
    i = baris_judul[0]
    tabel = mentah.iloc[i + 1:].copy()
    tabel.columns = [str(c).strip() for c in mentah.iloc[i]]
    tabel = tabel[tabel["Intent"].str.strip() != ""]
    return tabel


def status_kode(teks: str) -> str:
    """Menyeragamkan label status dari spreadsheet."""
    t = teks.lower()
    if "asumsi" in t and "use case" in t:
        return "use_case+asumsi_tim"
    if "asumsi" in t:
        return "asumsi_tim"
    if "use case" in t:
        return "use_case"
    return "lainnya"


def jenis_kode(teks: str) -> str:
    """Kategori jawaban untuk kode: statis, dihitung, backend, eskalasi, tolak."""
    t = teks.lower()
    if "tolak" in t:
        return "tolak"
    if "diteruskan" in t or "petugas" in t:
        return "eskalasi"
    if "backend" in t or "data order" in t:
        return "backend"
    if "hitung" in t:
        return "dihitung"
    return "statis"


def cek(tabel: pd.DataFrame) -> list:
    masalah = []
    kurang = [k for k in KOLOM_WAJIB if k not in tabel.columns]
    if kurang:
        return [f"kolom wajib tidak ada: {kurang}"]
    nama = tabel["Intent"].str.strip()
    if nama.duplicated().any():
        masalah.append(f"nama intent ganda: {sorted(set(nama[nama.duplicated()]))}")
    salah_format = [n for n in nama if not re.fullmatch(r"[a-z][a-z0-9_]*", n)]
    if salah_format:
        masalah.append(f"nama intent harus huruf kecil + garis bawah: {salah_format}")
    kosong = nama[tabel["Bahan jawaban"].str.strip() == ""].tolist()
    if kosong:
        masalah.append(f"bahan jawaban kosong: {kosong}")
    hilang = INTENT_WAJIB_ADA - set(nama)
    if hilang:
        masalah.append(f"intent pengaman tidak ada: {sorted(hilang)}")
    return masalah


def buat_json(tabel: pd.DataFrame, sumber: str) -> dict:
    intents = {}
    for _, r in tabel.iterrows():
        isi = {kunci: r[kolom].strip() for kolom, kunci in KOLOM_WAJIB.items() if kunci != "intent"}
        isi.update({kunci: r[kolom].strip() for kolom, kunci in KOLOM_OPSIONAL.items()
                    if kolom in tabel.columns and r[kolom].strip()})
        isi["status"] = status_kode(isi.pop("status_teks"))
        isi["tipe_jawaban"] = jenis_kode(isi["jenis_jawaban"])
        isi["perlu_konfirmasi"] = isi["status"] != "use_case"
        intents[r["Intent"].strip()] = isi
    return {
        "_meta": {
            "keterangan": "Daftar intent asisten Widi Laundry Coin Gatsu. JANGAN diedit langsung: "
                          "ubah spreadsheet, lalu jalankan konversi_intent.py.",
            "sumber": sumber,
            "link_spreadsheet": LINK_SPREADSHEET,
            "dibuat": date.today().isoformat(),
            "jumlah_intent": len(intents),
            "arti_status": {
                "use_case": "jawaban dari use case",
                "use_case+asumsi_tim": "sebagian dari use case, sebagian asumsi tim",
                "asumsi_tim": "asumsi tim, belum dikonfirmasi PIC",
            },
            "aturan_perlu_konfirmasi": "Jika perlu_konfirmasi = true, AI Service tidak boleh menyajikan "
                                       "jawaban sebagai kepastian: tambahkan kalimat untuk memastikan ke "
                                       "petugas, atau alihkan ke petugas, sampai dikonfirmasi PIC.", 
        },
        "intents": intents,
    }


def buat_markdown(data: dict) -> str:
    baris = ["# Daftar Intent Asisten Widi Laundry Coin Gatsu", "",
             f"Dibuat otomatis dari spreadsheet oleh `konversi_intent.py` pada {data['_meta']['dibuat']}. "
             "Jangan diedit langsung: ubah spreadsheet, lalu jalankan ulang skripnya.", "",
             f"Sumber utama: [Daftar Intent Asisten Widi Laundry Coin Gatsu (Google Sheets)]({LINK_SPREADSHEET})", "",
             "Aturan kasir terkini untuk tarif, pilihan jasa Turunin, bahan tambahan, dan status cucian dicatat di "
             "[Panduan Petugas](PANDUAN_PETUGAS.md#3-pilih-layanan-bahan-tambahan-dan-mode-pengerjaan). "
             "AI service dan validator DS menggunakan jawaban efektif yang dimuat oleh `ai-service/knowledge.py` dari `dataset_intent.json` untuk topik tersebut.", "",
             f"Total {data['_meta']['jumlah_intent']} intent. Status `asumsi_tim` = jawaban belum dikonfirmasi PIC.", "",
             "**Aturan untuk AI Service:** intent dengan `perlu_konfirmasi = ya` tidak boleh dijawab sebagai "
             "kepastian ke pelanggan. Tambahkan kalimat seperti \"mohon dipastikan ke petugas\", atau alihkan "
             "ke petugas, sampai jawabannya dikonfirmasi PIC.", "",
             "| No | Intent | Kelompok | Status | Perlu konfirmasi | Tipe jawaban | Maksud pertanyaan | Bahan jawaban | Bagian asumsi |",
             "|---|---|---|---|---|---|---|---|---|"]
    for no, (nama, isi) in enumerate(data["intents"].items(), start=1):
        sel = [str(no), f"`{nama}`", isi["kelompok"], isi["status"],
               "ya" if isi["perlu_konfirmasi"] else "tidak", isi["tipe_jawaban"],
               isi.get("maksud", ""), isi["jawaban"], isi.get("bagian_asumsi", "")]
        baris.append("| " + " | ".join(s.replace("|", "/") for s in sel) + " |")
    return "\n".join(baris) + "\n"


def main():
    if len(sys.argv) < 2:
        sys.exit("Pakai: python ai-service/scripts/konversi_intent.py <file .xlsx/.csv>")
    path = Path(sys.argv[1])
    tabel = baca_tabel(path)
    masalah = cek(tabel)
    if masalah:
        print("GAGAL, perbaiki di spreadsheet dulu:")
        for m in masalah:
            print("  -", m)
        sys.exit(1)
    data = buat_json(tabel, sumber=path.name)
    if FILE_JSON.exists():                                   # isi sama -> jangan tulis ulang
        lama = json.loads(FILE_JSON.read_text(encoding="utf-8"))
        if lama.get("intents") == data["intents"]:
            print(f"Tidak ada perubahan: {len(data['intents'])} intent sama dengan file di repo")
            return
    FILE_JSON.parent.mkdir(parents=True, exist_ok=True)
    FILE_MD.parent.mkdir(parents=True, exist_ok=True)
    FILE_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    FILE_MD.write_text(buat_markdown(data), encoding="utf-8")
    jumlah = pd.Series([v["status"] for v in data["intents"].values()]).value_counts().to_dict()
    print(f"OK: {data['_meta']['jumlah_intent']} intent | status: {jumlah}")
    print(f"  -> {FILE_JSON.relative_to(AKAR_REPO)}")
    print(f"  -> {FILE_MD.relative_to(AKAR_REPO)}")


if __name__ == "__main__":
    main()
