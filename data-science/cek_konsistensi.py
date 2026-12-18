import sys
from pathlib import Path

import config as C

FOLDER = Path(__file__).parent
AI_FOLDER = FOLDER.parent / "ai-service"
sys.path.insert(0, str(AI_FOLDER))
from knowledge import load_knowledge

FILE_LAPORAN = FOLDER / "reports" / "cek_konsistensi.json"

def rupiah(n: int) -> str:
    return "Rp" + f"{n:,}".replace(",", ".")
def daftar_cek() -> list:
    """(Fakta,intent, teks, yang harus muncul di jawaban)."""
    cek = [(f"Harga {paket}", "harga_layanan", f"{paket} {rupiah(harga)}") for paket, harga in C.KATALOG.items()]
    cek += [
        ("Kapasitas per mesin", "kapasitas_mesin", f"{C.KAPASITAS_MESIN_KG} kg"),
        ("Rumus jumlah mesin", "perkiraan_tagihan", f"berat/{C.KAPASITAS_MESIN_KG}"),
        ("Harga sabun", "bahan_tambahan", rupiah(C.HARGA_SABUN)),
        ("Harga pelembut", "bahan_tambahan", rupiah(C.HARGA_PELEMBUT)),
        ("Satuan bahan tambahan", "bahan_tambahan", "per sachet"),
        ("Jam operasional", "jam_operasional", f"{C.JAM_BUKA:02d}.00-{C.JAM_TUTUP:02d}.00"),
        ("Nilai koin", "cara_pakai_mesin", rupiah(C.NILAI_KOIN)),
        ("Jumlah mesin cuci", "ketersediaan_mesin", f"{C.JUMLAH_MESIN_CUCI} mesin cuci"),
        ("Jumlah mesin pengering", "ketersediaan_mesin", f"{C.JUMLAH_MESIN_PENGERING} mesin pengering"),
        ("Batas simpan", "batas_penyimpanan", f"{C.BATAS_SIMPAN_HARI} hari"),
    ]
    cek += [(f"Metode bayar {m}", "metode_pembayaran", m) for m in C.METODE_BAYAR]
    cek += [(f"Status {s}", "status_pesanan", s) for s in C.STATUS_URUT]
    return cek


def main():
    intents, _ = load_knowledge(AI_FOLDER)
    hasil = []
    for fakta, intent, teks in daftar_cek():
        jawaban = intents.get(intent, {}).get("jawaban", "")
        hasil.append((fakta, intent, teks, teks.lower() in jawaban.lower()))

    gagal = [h for h in hasil if not h[3]]
    baris = ["# Cek Konsistensi Data Sintetis dan Jawaban Chatbot", "",
             "Tugas todo 37. Fakta di `data-science/config.py` (generator) dibandingkan dengan "
             "jawaban efektif dari `ai-service/knowledge.py` (basis data yang dipakai asisten AI).", "",
             f"Hasil: **{len(hasil) - len(gagal)} dari {len(hasil)} cocok**.", "",
             "| Fakta | Intent | Harus muncul | Hasil |", "|---|---|---|---|"]
    baris += [f"| {f} | `{i}` | {t} | {'COCOK' if ok else 'BEDA'} |" for f, i, t, ok in hasil]
    FILE_LAPORAN.parent.mkdir(exist_ok=True)
    FILE_LAPORAN.write_text("\n".join(baris) + "\n", encoding="utf-8")

    for f, i, t, ok in hasil:
        print(f"  {f:<34} {'COCOK' if ok else 'BEDA  <- cek ' + i}")
    print(f"\n{len(hasil) - len(gagal)} dari {len(hasil)} cocok | laporan: reports/{FILE_LAPORAN.name}")
    if gagal:
        sys.exit(1)


if __name__ == "__main__":
    main()
