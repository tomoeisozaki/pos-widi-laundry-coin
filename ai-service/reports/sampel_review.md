# Sampel review dataset intent (#5)

Dibuat otomatis oleh `scripts/sampel_review.py`. Reviewer: Ida Bagus dan Putu. Koreksi ditulis sebagai komentar PR atau langsung di `data/dataset_intent.csv`, lalu jalankan ulang validasi, split, dan cek keseimbangan.

Total 1060 baris, 21 intent. Penulis: `draf_ai_direview` 1018, `putu` 42.

Yang perlu dicek: label benar, kalimat terdengar wajar untuk petugas/pelanggan di Denpasar, kata Bali tepat makna, dan tidak ada data pelanggan asli.

## `harga_layanan` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| yang dilipetin rapi harganya brapa | pelanggan | draf_ai_direview |
| pelanggan mau tau harga per mesin bukan per kilo | petugas | draf_ai_direview |
| kalo pake yang turunin itu nambah berapa dari cuci kering biasa | pelanggan | draf_ai_direview |
| permisi mau nanya harga laundry nya | pelanggan | draf_ai_direview |
| tolong sebutkan tarif 5 paket | petugas | draf_ai_direview |

## `perkiraan_tagihan` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| berapa duit yg perlu saya siapin buat 2 mesin paket turunin | pelanggan | draf_ai_direview |
| ibu bawa 7 kg minta lipat total brp | petugas | draf_ai_direview |
| selimut 2 sama baju 6 kilo kira2 habis brp ya kalo lipat | pelanggan | draf_ai_direview |
| hitungin dong 18,5 kg cuci kering | pelanggan | draf_ai_direview |
| pelanggan cuma pegang 40rb cukup tidak untuk 11 kg cuci kering | petugas | draf_ai_direview |

## `kapasitas_mesin` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| kalau beratnya 16 kilo pas dua mesin atau tiga | pelanggan | draf_ai_direview |
| selimut tebal 3 lembar muat berapa mesin | petugas | draf_ai_direview |
| bisa dijejelin aja ga biar satu mesin | pelanggan | draf_ai_direview |
| 9 kilo kelebihan dikit, masih bisa satu mesin kan | pelanggan | draf_ai_direview |
| pelanggan belum timbang mau tau perlu berapa mesin | petugas | draf_ai_direview |

## `jenis_layanan` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| yang dikerjain petugas itu paket yg mana aja | pelanggan | draf_ai_direview |
| pelanggan mau nyuci sendiri pakai mesin | petugas | draf_ai_direview |
| ini laundry koin yang nyuci sendiri kan | pelanggan | draf_ai_direview |
| saya baru pertama kali kesini sistemnya gimana | pelanggan | draf_ai_direview |
| apa yang dikerjakan petugas di paket cuci kering lipat | petugas | draf_ai_direview |

## `estimasi_selesai` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| besok pagi udah bisa diambil kan kalau naruh malem ini | pelanggan | draf_ai_direview |
| pelanggan minta selesai sebelum jam 5 | petugas | draf_ai_direview |
| mesin cuci itu sekali jalan berapa menit | pelanggan | draf_ai_direview |
| ngeringnya makan waktu brp lama | pelanggan | draf_ai_direview |
| ibu tanya bisa jadi hari ini atau besok | petugas | draf_ai_direview |

## `status_pesanan` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| bisa cek progres order saya ga kak | pelanggan | draf_ai_direview |
| apakah order pak ketut sudah diambil | petugas | draf_ai_direview |
| saya mau jemput sekarang punya saya udah jadi? | pelanggan | draf_ai_direview |
| tolong dicek ya nomor ordernya ada di struk saya ujungnya 018 | pelanggan | draf_ai_direview |
| lihat status order WLG-20261210-017 yang masuk tadi pagi | petugas | draf_ai_direview |

## `persetujuan_kontak` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| wajib daftar nomor ya buat nyuci disini | pelanggan | draf_ai_direview |
| cust khawatir nomornya dipakai promosi | petugas | draf_ai_direview |
| mbok tiyang ten madue wa nggih | pelanggan | draf_ai_direview |
| nomor hp ini dipakai buat apa aja sih | pelanggan | draf_ai_direview |
| boleh simpan nomor tanpa centang persetujuan? | petugas | draf_ai_direview |

## `bahan_tambahan` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| sabunnya aman buat kulit sensitif ga | pelanggan | draf_ai_direview |
| cust tanya jenis deterjen yang dipakai | petugas | draf_ai_direview |
| anak saya alergi deterjen boleh bawa sabun bayi sendiri? | pelanggan | draf_ai_direview |
| pelembut nya wangi apa | pelanggan | draf_ai_direview |
| pelanggan tanya pelembut wajib atau opsional | petugas | draf_ai_direview |

## `bukti_transaksi` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| invoicenya ada rincian harganya kan | pelanggan | draf_ai_direview |
| apa saja isi invoice digital | petugas | draf_ai_direview |
| struk kertasnya ada ga atau cuma digital | pelanggan | draf_ai_direview |
| bisa minta tautan invoice yang ada barcode ordernya kak | pelanggan | draf_ai_direview |
| pelanggan mau tahu letak nomor order di invoice | petugas | draf_ai_direview |

## `lokasi_toko` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| plang tokonya warna apa | pelanggan | draf_ai_direview |
| apakah ada cabang lain | petugas | draf_ai_direview |
| patokannya apa biar ga nyasar | pelanggan | draf_ai_direview |
| seberang rumah sakit yang mana | pelanggan | draf_ai_direview |
| penjelasan arah dari arah ubung | petugas | draf_ai_direview |

## `alihkan_petugas` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| kok cucian saya ketuker sama orang lain | pelanggan | draf_ai_direview |
| pengering tidak panas | petugas | draf_ai_direview |
| kemeja kerja saya sobek pas diambil | pelanggan | draf_ai_direview |
| pengering ga panas cucian masih basah | pelanggan | draf_ai_direview |
| pintu mesin macet tidak bisa dibuka | petugas | draf_ai_direview |

## `luar_layanan` (60 contoh: 36 pelanggan, 24 petugas)

| teks | suara | penulis |
|---|---|---|
| cust tanya tarif parkir mobil di rs | petugas | draf_ai_direview |
| toilet umum dimana ya | pelanggan | draf_ai_direview |
| kamu robot ya namanya siapa | pelanggan | draf_ai_direview |
| berapa harga mesin cuci kalau mau beli buat rumah | pelanggan | draf_ai_direview |
| cust tanya jual masker dan tisu | petugas | draf_ai_direview |

## `jam_operasional` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| toko tutup jam berapa hari sabtu | pelanggan | draf_ai_direview |
| toko tutup saat nyepi berapa lama | petugas | draf_ai_direview |
| kalau malem terakhir terima cucian jam brp | pelanggan | draf_ai_direview |
| hari ini buka ga soalnya ada upacara di banjar | pelanggan | draf_ai_direview |
| cust tanya buka 24 jam atau tidak | petugas | draf_ai_direview |

## `metode_pembayaran` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| harus lunas dulu sebelum dicuci ya | pelanggan | draf_ai_direview |
| bayar sebelum atau sesudah cucian diproses | petugas | draf_ai_direview |
| bisa ngutang dulu ga bayar besok | pelanggan | draf_ai_direview |
| ovo atau dana bisa ga | pelanggan | draf_ai_direview |
| pelanggan minta bayar besok | petugas | draf_ai_direview |

## `promo_potongan` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| harga grosir buat villa ada ga | pelanggan | draf_ai_direview |
| cust nego harga | petugas | draf_ai_direview |
| kartu stempel ada ga kayak laundry lain | pelanggan | draf_ai_direview |
| harga langganan bulanan ada? | pelanggan | draf_ai_direview |
| pelanggan tanya cashback qris | petugas | draf_ai_direview |

## `cara_pakai_mesin` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| harus pilih mode apa buat sprei | pelanggan | draf_ai_direview |
| turis tanya arti tombol di mesin | petugas | draf_ai_direview |
| pintunya harus ditutup dulu baru masukin koin? | pelanggan | draf_ai_direview |
| suhu air bisa dipilih ga | pelanggan | draf_ai_direview |
| berapa koin untuk cuci dan kering | petugas | draf_ai_direview |

## `ketersediaan_mesin` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| bisa pakai 4 mesin barengan ga | pelanggan | draf_ai_direview |
| pelanggan tanya apa ada dua pengering kosong sekarang | petugas | draf_ai_direview |
| mesin cuci yang kosong sisa berapa | pelanggan | draf_ai_direview |
| sebelum ke toko boleh cek masih ada pengering kosong ga | pelanggan | draf_ai_direview |
| berapa mesin cuci yang ada | petugas | draf_ai_direview |

## `batas_penyimpanan` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| cucian yang udah lewat seminggu masih bisa diambil? | pelanggan | draf_ai_direview |
| keluarga pasien minta titip simpan sampai pulang | petugas | draf_ai_direview |
| nanti diingetin ga kalau belum ambil | pelanggan | draf_ai_direview |
| cucian yang ga diambil disumbangin ya | pelanggan | draf_ai_direview |
| cust tanya cucian bisa bau kalau disimpan lama | petugas | draf_ai_direview |

## `pengambilan_diwakilkan` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| pacar saya yang ambil cukup kasih nomor order? | pelanggan | draf_ai_direview |
| tetangga pelanggan mau ambil cucian | petugas | draf_ai_direview |
| kirim screenshot invoice ke adik saya cukup buat ambil? | pelanggan | draf_ai_direview |
| grab bisa ambilin cucian saya trus anter ke rs | pelanggan | draf_ai_direview |
| pelanggan minta satpam rumah sakit datang ambil cucian pakai nomor order | petugas | draf_ai_direview |

## `layanan_lain` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| cuci sofa juga ga | pelanggan | draf_ai_direview |
| pelanggan minta setrika saja tanpa cuci | petugas | draf_ai_direview |
| cuci helm ada ga | pelanggan | draf_ai_direview |
| tas kulit bisa dicuci di sini? | pelanggan | draf_ai_direview |
| cust tanya cuci tas kulit | petugas | draf_ai_direview |

## `pembatalan_pesanan` (50 contoh: 30 pelanggan, 20 petugas)

| teks | suara | penulis |
|---|---|---|
| batalin aja deh antriannya kelamaan | pelanggan | draf_ai_direview |
| pelanggan minta batal order karena salah pilih layanan dan mesin belum jalan | petugas | draf_ai_direview |
| cancel order WLG-20261208-005 bisa ga | pelanggan | draf_ai_direview |
| uangnya dibalikin lewat apa kalau batal | pelanggan | draf_ai_direview |
| cust tanya bisa batal paket lipat sebelum cucian masuk mesin | petugas | draf_ai_direview |

## Contoh tulisan Putu (42 baris, dari `contoh_pelanggan`/`contoh_petugas` di intents.json)

Dipakai sebagai acuan gaya bahasa untuk draf AI.

| intent | teks | suara |
|---|---|---|
| `harga_layanan` | kak paket yang sampe dilipet harganya brp ya | pelanggan |
| `harga_layanan` | tarif paket paling lengkap | petugas |
| `perkiraan_tagihan` | bawaan saya kira2 11 kilo, cuci sama kering jadinya brp | pelanggan |
| `perkiraan_tagihan` | hitung 13,5 kg paket turunin | petugas |
| `kapasitas_mesin` | seprai king size sama 2 handuk masuk satu mesin ga | pelanggan |
| `kapasitas_mesin` | 22 kg dipecah jadi berapa mesin | petugas |
| `jenis_layanan` | saya mau nitip aja bisa ga, ada urusan di rs | pelanggan |
| `jenis_layanan` | penjelasan paket turunin | petugas |
| `estimasi_selesai` | kalo saya taruh sekarang, pulang besuk udah jadi belum | pelanggan |
| `estimasi_selesai` | perkiraan jam jadi untuk order yang masuk sekarang | petugas |
| `status_pesanan` | punya saya yang atas nama bu ketut udah keluar dari pengering? | pelanggan |
| `status_pesanan` | order WLG-20261202-014 sekarang di tahap apa | petugas |
| `persetujuan_kontak` | nomor hp saya ga dipake buat yang lain kan | pelanggan |
| `persetujuan_kontak` | pelanggan ragu kasih nomor, jelaskan apa | petugas |
| `bahan_tambahan` | deterjennya udah termasuk belum kak | pelanggan |
| `bahan_tambahan` | pelanggan tanya sabun dihitung per mesin | petugas |
| `bukti_transaksi` | struknya bisa dikirim ke wa aja ga kak | pelanggan |
| `bukti_transaksi` | kirim ulang invoice pelanggan tadi pagi | petugas |
| `lokasi_toko` | dari lobi puri bunda nyebrang ya kak? | pelanggan |
| `lokasi_toko` | patokan toko untuk pelanggan dari luar kota | petugas |
| `alihkan_petugas` | handuk saya ada yang kurang satu | pelanggan |
| `alihkan_petugas` | mesin nomor 2 tidak mau berputar | petugas |
| `luar_layanan` | ruang nifas puri bunda di lantai berapa | pelanggan |
| `luar_layanan` | pelanggan tanya jual nasi bungkus | petugas |
| `jam_operasional` | besok pagi jam 6 udah bisa masuk belum | pelanggan |
| `jam_operasional` | pelanggan tanya toko libur saat nyepi | petugas |
| `metode_pembayaran` | bayarnya bisa scan barcode ga kak | pelanggan |
| `metode_pembayaran` | pelanggan cuma bawa uang pecahan besar | petugas |
| `promo_potongan` | saya tiap minggu nyuci disini, ada harga langganan? | pelanggan |
| `promo_potongan` | pelanggan tanya potongan untuk keluarga pasien | petugas |
| `cara_pakai_mesin` | koinnya dimasukin dulu atau pencet tombolnya dulu | pelanggan |
| `cara_pakai_mesin` | urutan pakai mesin pengering untuk pelanggan baru | petugas |
| `ketersediaan_mesin` | lagi penuh ga mesinnya, mau kesana sekarang | pelanggan |
| `ketersediaan_mesin` | total mesin cuci dan pengering yang tersedia | petugas |
| `batas_penyimpanan` | saya baru bisa ambil lusa, masih disimpenin kan | pelanggan |
| `batas_penyimpanan` | aturan cucian yang lebih dari seminggu tidak diambil | petugas |
| `pengambilan_diwakilkan` | nanti adik saya yang ambil, cukup sebut nomor order? | pelanggan |
| `pengambilan_diwakilkan` | pelanggan menitip pengambilan ke ojek online | petugas |
| `layanan_lain` | bisa sekalian disetrika ga kak | pelanggan |
| `layanan_lain` | pelanggan tanya cuci karpet masjid | petugas |
| `pembatalan_pesanan` | udah bayar tapi ga jadi nyuci, uangnya bisa balik? | pelanggan |
| `pembatalan_pesanan` | pelanggan minta batal sebelum mesin jalan | petugas |

## `luar_topik_uji.csv` (khusus uji domain gate #23, tidak ikut train/test)

| teks | kategori |
|---|---|
| kamar vip puri bunda semalam berapa | rumah_sakit |
| toko bunga dekat rs buat jenguk ada ga | belanja |
| di mana beli lawar yang enak dekat sini | makanan |
| jam berapa kapal ke nusa penida berangkat dari sanur | transportasi |
| sore ini bakal banjir ga di jalan gatsu | cuaca |
| siapa presiden indonesia pertama | umum |
| tolong buatkan puisi tentang ibu | umum |
| cara mengurus perpanjangan sim di denpasar | administrasi |
| kurs dolar hari ini berapa | keuangan |
| film apa yang lagi tayang di bioskop | hiburan |
| laundry jas pengantin yang terpercaya di kuta apa | laundry_lain |
| servis mesin cuci rumah yang bisa dipanggil ke rumah | laundry_lain |
