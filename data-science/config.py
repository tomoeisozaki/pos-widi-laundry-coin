""""
config.py - semua angka untuk generator data transaksi SINTESIS Widi Laundry Coin Gatsu.
Ubah angka di sini saja, lalu jalankan uang generate_transaksi.py dan buat_tabel_asumsi.py
"""

#======================================================================================================= 1. Fakta bisnis
#Dipakai juga oleh daftar intent. Harus sama persis. 

KATALOG ={              # harga per mesin (Rp)
    "Cuci": 10_000,
    "Kering": 10_000,
    "Cuci + Kering": 20_000,
    "Cuci + Kering + Turunin": 25_000,
    "Cuci + Kering + Lipat": 30_000,
    "Cuci + Turunin": 15_000,
    "Kering + Turunin": 15_000,
}
KAPASITAS_MESIN_KG = 8
PAKET_JASA_PETUGAS = ["Cuci + Kering + Turunin", "Cuci + Kering + Lipat", "Cuci + Turunin", "Kering + Turunin"]
KOIN_PER_MESIN = {"Cuci": 1, "Kering": 1, "Cuci + Kering": 2, "Cuci + Kering + Turunin": 2, 
                  "Cuci + Kering + Lipat": 2, "Cuci + Turunin": 1, "Kering + Turunin": 1}

NILAI_KOIN = 10_000  
HARGA_SABUN = 2_000  # Rp per sachet
HARGA_PELEMBUT = 2_000  # Rp per sachet
JAM_BUKA = 7   #07.00 WITA
JAM_TUTUP = 21  #21.00 WITA
HARI_TUTUP = ["2026-03-19"]   # Hari Raya Nyepi, 2026
METODE_BAYAR = ["Tunai", "QRIS",]
JUMLAH_MESIN_CUCI = 6
JUMLAH_MESIN_PENGERING = 6
BATAS_SIMPAN_HARI = 7  
STATUS_URUT = ["Diterima", "Dicuci", "Dikeringkan", "Dilipat", "Siap diambil", "Sudah diambil"]

#======================================================================================================= 2. ASUMSI BISNIS
#Asumsi ini dipakai untuk generate data transaksi.
SEED = 2026
TANGGAL_MULAI = "2026-07-30"
JUMLAH_HARI = 120

RATA2_ORDER_AWAL = 18
RATA2_ORDER_AKHIR = 22
FAKTOR_HARI = {0: 0.95, 1: 0.90, 2: 0.95, 3: 1.00, 4: 1.05, 5: 1.20, 6:1.25}  # Senin=0
HARI_KHUSUS = {"2026-08-17": 0.70, "2026-09-25": 1.30}
BOBOT_JAM = {7:4 , 8:9, 9:10, 10:8, 11:6, 12:5, 13:5, 14:5, 15:6, 16:8, 17:9,
                18:8, 19:5}
PORSI_SEGMEN = {"Keluarga pasien": 0.50, "Ibu rumah tangga": 0.25, "Anak kos": 0.25}
BERAT_SEGMEN = {"Keluarga pasien": (5.0, 1.5), "Ibu rumah tangga": (9.0, 3.0), "Anak kos": (4.5, 1.2)}
BERAT_MIN, BERAT_MAX = 1.0, 20.0
PELUANG_PELANGGAN_LAMA = {"Keluarga pasien": 0.25, "Ibu rumah tangga": 0.65, "Anak kos": 0.70}
# Simulasi historis Juli–November menggunakan lima paket awal; katalog di atas memuat opsi kasir terbaru.
PORSI_LAYANAN = {"Cuci + Kering": 0.45, "Cuci + Kering + Lipat": 0.20, "Cuci + Kering + Turunin": 0.15,
                 "Cuci": 0.10, "Kering": 0.10}
PELUANG_BELI_SABUN = 0.40
PELUANG_BELI_PELEMBUT = 0.30
PORSI_METODE_BAYAR = {"Tunai": 0.60, "QRIS": 0.40}
PELUANG_SETUJU_KONTAK = {"jasa_petugas": 0.60, "self_service": 0.15}
JEDA_DENGAN_KONTAK = {"median_jam": 1.5, "telat_24jam":0.02, "tidak_diambil":0.005}
JEDA_TANPA_KONTAK = {"median_jam": 4.0, "telat_24jam":0.10, "tidak_diambil":0.04}
JEDA_SELF_SERVICE_MAKS_MENIT = 15

DURASI_CUCI = (35, 5)  #(Rata-rata,simpangan baku) menit
DURASI_KERING = (45, 7)
ANTRIAN_MAKS_MENIT = 30
TAMBAHAN_TURUNIN_MENIT = 10
TAMBAHAN_LIPAT_MENIT = 30

PROPORSI_DATA_KOTOR = 0.01

#======================================================================================================= 3. SUMBER&ALASAN

# nama konstanta ->(kelompok, sumber, alasan)
UC, PP, AT = "Use Case", "Project Plan", "Asumsi Tim"
SUMBER = {
    "KATALOG": ("Fakta bisnis", UC + " + PR #18", "Lima tarif awal dan dua kombinasi Turunin yang disepakati tim."),
    "KAPASITAS_MESIN_KG": ("Fakta bisnis", UC, "Proses bisnis: timbang maksimal 8 kg per mesin"),
    "PAKET_JASA_PETUGAS": ("Fakta bisnis", AT, "Turunin/Lipat dikerjakan oleh petugas: biaya jasa termasuk harga paket"),
    "KOIN_PER_MESIN": ("Fakta bisnis", AT, "1 koin = 1 siklus mesin (cuci atau kering)"),
    "NILAI_KOIN": ("Fakta bisnis", AT, "Harga 1 siklus = Rp 10.000 sesuai katalog Cuci/Kering"),
    "HARGA_SABUN":("Fakta bisnis", AT, "Rp per sachet sesuai aturan kasir PR #18"),
    "HARGA_PELEMBUT":("Fakta bisnis", AT, "Rp per sachet sesuai aturan kasir PR #18"),
    "JAM_BUKA": ("Fakta bisnis", AT, "Intent jam_operasional"),
    "JAM_TUTUP": ("Fakta bisnis", AT, "Intent jam_operasional"),
    "HARI_TUTUP": ("Fakta bisnis", AT, "Intent jam_operasional : tutup saat hari raya Nyepi"),
    "METODE_BAYAR": ("Fakta bisnis", AT, "Intent metode_bayar"),
    "JUMLAH_MESIN_CUCI": ("Fakta bisnis", AT, "Intent ketersediaan_mesin"),
    "JUMLAH_MESIN_PENGERING": ("Fakta bisnis", AT, "Intent ketersediaan_mesin"),
    "BATAS_SIMPAN_HARI": ("Fakta bisnis", AT, "Intent batas_penyimpanan"),
    "STATUS_URUT": ("Fakta bisnis", PP, "Alur status cucian di Project Plan"),
    "SEED": ("Asumsi generator", AT, "Agar hasil generate data transaksi bisa direproduksi"),
    "TANGGAL_MULAI": ("Asumsi generator", AT, "120 hari mulai dari 30 Juli 2026 berakhir 26 November 2026"),
    "JUMLAH_HARI": ("Asumsi generator", PP, "Dataset transaksi sintesis untuk 120 hari"),
    "RATA2_ORDER_AWAL": ("Asumsi generator", AT, "Laundry koin kecil; tidak ada data asli"),
    "RATA2_ORDER_AKHIR": ("Asumsi generator", AT, "Sedikit tren naik agar forcast dataset punya pola"),
    "FAKTOR_HARI": ("Asumsi generator", AT, "Ibu rumah tangga dan Anak kos mencuci di akhir pekan"),
    "HARI_KHUSUS": ("Asumsi generator", AT, "17 Agustus lebih sepi; long weekend lebih ramai"),
    "BOBOT_JAM": ("Asumsi generator", AT, "Puncak jam besuk pagi dan pulang kerja; order terakhir 19.xx"),
    "PORSI_SEGMEN": ("Asumsi generator", UC + " + " + AT, "Keluarga pasien disebut pelanggan utama"),
    "BERAT_SEGMEN": ("Asumsi generator", AT, "Cucian satu keluarga lebih banyak dari Anak kos"),
    "BERAT_MIN": ("Asumsi generator", AT, "Batas bawah wajar satu order"),
    "BERAT_MAX": ("Asumsi generator", AT, "Batas atas wajar satu order (3 mesin)"),
    "PELUANG_PELANGGAN_LAMA": ("Asumsi generator", AT, "Keluarga pasien hanya singgah selama rawat inap"),
    "PORSI_LAYANAN": ("Asumsi generator", AT, "Lima paket simulasi historis sebelum perluasan katalog pada PR #18"),
    "PELUANG_BELI_SABUN": ("Asumsi generator", AT, "Sebagian pelanggan membawa sabun sendiri"),
    "PELUANG_BELI_PELEMBUT": ("Asumsi generator", AT, "Pelembut lebih jarang dibeli dari sabun"),
    "PORSI_METODE_BAYAR": ("Asumsi generator", AT, "Tunai masih dominan di usaha kecil"),
    "PELUANG_SETUJU_KONTAK": ("Asumsi generator", UC + " + " + AT, "Nomor diberikan sukarela; lebih sering pada order titipan"),
    "JEDA_DENGAN_KONTAK": ("Asumsi generator", UC + " + " + AT, "Pelanggan yang dikabari mengambil lebih cepat"),
    "JEDA_TANPA_KONTAK": ("Asumsi generator", UC + " + " + AT, "Tanpa kabar, cucian lebih sering terlambat/ditinggal (masalah utama use case)"),
    "JEDA_SELF_SERVICE_MAKS_MENIT": ("Asumsi generator", AT, "Pelanggan self-service menunggu di tempat"),
    "DURASI_CUCI": ("Asumsi generator", AT, "Total proses mendekati estimasi +-2 jam (use case)"),
    "DURASI_KERING": ("Asumsi generator", AT, "Total proses mendekati estimasi +-2 jam (use case)"),
    "ANTRIAN_MAKS_MENIT": ("Asumsi generator", AT, "Tunggu mesin kosong pada jam ramai"),
    "TAMBAHAN_TURUNIN_MENIT": ("Asumsi generator", AT, "Waktu petugas memindahkan cucian"),
    "TAMBAHAN_LIPAT_MENIT": ("Asumsi generator", AT, "Waktu petugas melipat"),
    "PROPORSI_DATA_KOTOR": ("Asumsi generator", AT, "Bahan latihan data wrangling, di file terpisah"),
}

