"""app.py - Dashboard analitik Widi Laundry Coin Gatsu (Streamlit)."""
from pathlib import Path
import pandas as pd
import plotly.express as px
import streamlit as st

import validasi_data as V

DATA_DEFAULT = Path(__file__).parent / "data" / "transaksi_sintetis.csv"
KOLOM_WAJIB = [
    "no_order", "tanggal", "hari", "waktu_masuk", "id_pelanggan",
    "segmen_pelanggan", "setuju_kontak", "berat_kg", "jumlah_mesin",
    "layanan", "tipe_layanan", "harga_per_mesin", "biaya_tambahan",
    "total", "metode_bayar", "waktu_siap", "waktu_diambil",
    "status_akhir", "lewat_batas_simpan",
]
URUTAN_HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]


def validasi_kolom(df: pd.DataFrame) -> list[str]:
    """Kembalikan daftar kolom wajib yang belum ada di DataFrame."""
    return [k for k in KOLOM_WAJIB if k not in df.columns]


def muat_data(file_unggah) -> tuple[pd.DataFrame, bool]:
    """Muat CSV unggahan atau dataset default, lalu validasi kolom wajibnya."""
    dari_unggah = file_unggah is not None
    df = pd.read_csv(file_unggah if dari_unggah else DATA_DEFAULT)
    kurang = validasi_kolom(df)
    if kurang:
        raise ValueError(f"Kolom CSV kurang: {', '.join(kurang)}")

    df["tanggal_dt"] = pd.to_datetime(df["tanggal"], errors="coerce")
    if df["tanggal_dt"].isna().all():
        raise ValueError("Kolom 'tanggal' tidak dapat dibaca sebagai tanggal yang valid.")
    df["waktu_masuk_dt"] = pd.to_datetime(df["waktu_masuk"], errors="coerce")
    df["waktu_siap_dt"] = pd.to_datetime(df["waktu_siap"], errors="coerce")
    df["waktu_diambil_dt"] = pd.to_datetime(df["waktu_diambil"], errors="coerce")
    df["jam_masuk"] = df["waktu_masuk_dt"].dt.hour
    return df, dari_unggah


def hitung_kpi(df: pd.DataFrame) -> dict:
    """Hitung indikator bisnis utama untuk periode terpilih."""
    total_order = len(df)
    belum_diambil = int((df["status_akhir"] == "Siap diambil").sum())
    lewat_batas = int(df["lewat_batas_simpan"].astype(bool).sum())
    return {
        "total_order": total_order,
        "total_pendapatan": int(df["total"].sum()),
        "rata2_berat": float(df["berat_kg"].mean()) if total_order else 0.0,
        "total_mesin": int(df["jumlah_mesin"].sum()),
        "belum_diambil": belum_diambil,
        "lewat_batas": lewat_batas,
    }


def main():
    st.set_page_config(page_title="Dashboard Widi Laundry Coin Gatsu", layout="wide")
    st.title("Dashboard Operasional — Widi Laundry Coin Gatsu")
    st.warning(
        "**LABEL DATA SINTETIS:** Dataset bawaan dashboard ini adalah **data sintetis** "
        "(120 hari, seed `2026`), bukan data transaksi asli UMKM. "
        "Gunakan hanya untuk demonstrasi analitik dan pengujian."
    )

    with st.sidebar:
        st.header("Sumber Data & Filter")
        file_unggah = st.file_uploader("Unggah CSV Transaksi", type=["csv"])
        try:
            df, dari_unggah = muat_data(file_unggah)
        except Exception as exc:
            st.error(f"Gagal memuat CSV: {exc}")
            st.stop()

        label_sumber = "CSV Unggahan" if dari_unggah else "Dataset Sintetis Bawaan"
        st.caption(f"Sumber aktif: **{label_sumber}** ({len(df):,} baris)")

        min_tgl = df["tanggal_dt"].min().date()
        max_tgl = df["tanggal_dt"].max().date()
        tgl_mulai = st.date_input("Tanggal mulai", value=min_tgl, min_value=min_tgl, max_value=max_tgl)
        tgl_akhir = st.date_input("Tanggal akhir", value=max_tgl, min_value=min_tgl, max_value=max_tgl)

        if tgl_mulai > tgl_akhir:
            st.error("Rentang tanggal tidak valid: tanggal mulai tidak boleh melebihi tanggal akhir.")
            st.stop()

        opsi_segmen = sorted(df["segmen_pelanggan"].dropna().unique())
        pilih_segmen = st.multiselect("Segmen pelanggan", opsi_segmen, default=opsi_segmen)

    df_f = df[
        (df["tanggal_dt"].dt.date >= tgl_mulai)
        & (df["tanggal_dt"].dt.date <= tgl_akhir)
        & (df["segmen_pelanggan"].isin(pilih_segmen))
    ].copy()

    if df_f.empty:
        st.info("Tidak ada data transaksi pada filter yang dipilih.")
        st.stop()

    kpi = hitung_kpi(df_f)
    c1, c2, c3, c4, c5 = st.columns(5)
    c1.metric("Total Order", f"{kpi['total_order']:,}")
    c2.metric("Total Pendapatan", f"Rp{kpi['total_pendapatan']:,}".replace(",", "."))
    c3.metric("Rata-rata Berat", f"{kpi['rata2_berat']:.2f} kg")
    c4.metric("Total Pemakaian Mesin", f"{kpi['total_mesin']:,}")
    c5.metric("Lewat Batas 7 Hari", f"{kpi['lewat_batas']} ({kpi['belum_diambil']} siap ambil)")

    st.divider()
    col_kiri, col_kanan = st.columns(2)

    with col_kiri:
        harian = (
            df_f.groupby("tanggal_dt", as_index=False)
            .agg(jumlah_order=("no_order", "count"), pendapatan=("total", "sum"))
            .sort_values("tanggal_dt")
        )
        harian["rata2_7hari"] = harian["jumlah_order"].rolling(7).mean()
        fig_tren = px.line(
            harian, x="tanggal_dt", y=["jumlah_order", "rata2_7hari"],
            title="[SINTETIS] Tren Order Harian & Rata-rata 7 Hari",
            labels={"tanggal_dt": "Tanggal", "value": "Order", "variable": "Seri"},
        )
        st.plotly_chart(fig_tren, width="stretch")

    with col_kanan:
        per_hari = (
            df_f.groupby(["tanggal", "hari"], as_index=False)
            .agg(jumlah_order=("no_order", "count"))
            .groupby("hari", as_index=False)
            .agg(rata2_order=("jumlah_order", "mean"))
        )
        per_hari["hari"] = pd.Categorical(per_hari["hari"], categories=URUTAN_HARI, ordered=True)
        per_hari = per_hari.sort_values("hari")
        fig_hari = px.bar(
            per_hari, x="hari", y="rata2_order",
            title="[SINTETIS] Rata-rata Order per Hari",
            labels={"hari": "Hari", "rata2_order": "Rata-rata Order"},
        )
        st.plotly_chart(fig_hari, width="stretch")

    col_a, col_b = st.columns(2)
    with col_a:
        per_jam = df_f.groupby("jam_masuk", as_index=False).agg(jumlah_order=("no_order", "count"))
        fig_jam = px.bar(
            per_jam, x="jam_masuk", y="jumlah_order",
            title="[SINTETIS] Sebaran Order per Jam Masuk",
            labels={"jam_masuk": "Jam (WITA)", "jumlah_order": "Jumlah Order"},
        )
        st.plotly_chart(fig_jam, width="stretch")

    with col_b:
        per_layanan = (
            df_f.groupby("layanan", as_index=False)
            .agg(pendapatan=("total", "sum"), order=("no_order", "count"))
            .sort_values("pendapatan", ascending=False)
        )
        fig_layanan = px.bar(
            per_layanan, x="layanan", y="pendapatan",
            title="[SINTETIS] Pendapatan per Paket Layanan",
            labels={"layanan": "Paket", "pendapatan": "Pendapatan (Rp)"},
        )
        st.plotly_chart(fig_layanan, width="stretch")

    st.subheader("Dampak Notifikasi Kontak WhatsApp (Order Jasa Petugas)")
    jasa = df_f[df_f["tipe_layanan"] == "jasa_petugas"].copy()
    if not jasa.empty:
        jasa["jeda_jam"] = (jasa["waktu_diambil_dt"] - jasa["waktu_siap_dt"]).dt.total_seconds() / 3600
        ringkas = jasa.groupby("setuju_kontak", as_index=False).agg(
            total_order=("no_order", "count"),
            median_jeda_jam=("jeda_jam", "median"),
            lewat_batas_7hari=("lewat_batas_simpan", "sum"),
        ).round(2)
        st.dataframe(ringkas, width="stretch", hide_index=True)
        st.info(
            "**Rekomendasi untuk Owner:** Minta persetujuan nomor WhatsApp pada order jasa petugas dan kirim "
            "notifikasi via tombol WhatsApp saat status menjadi `Siap diambil` untuk menekan penumpukan cucian."
        )
    else:
        st.caption("Tidak ada order jasa petugas pada filter terpilih.")

    with st.expander("Audit 15 Aturan Bisnis (validasi_data.py)"):
        hasil = [(nama, int(salah.sum())) for nama, salah in V.cek_semua(df_f)]
        st.dataframe(
            pd.DataFrame(hasil, columns=["Aturan Bisnis", "Jumlah Pelanggaran"]),
            width="stretch", hide_index=True,
        )


if __name__ == "__main__":
    main()
