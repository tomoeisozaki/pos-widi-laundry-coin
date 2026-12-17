"""Dashboard analisis transaksi & forecast order Widi Laundry Coin (DATA SINTETIS).

Jalankan: streamlit run app.py
"""

from pathlib import Path
import os

import pandas as pd
import streamlit as st
from sklearn.metrics import mean_absolute_error

from forecast.forecast_order import HARI_LATIH, HORIZON, evaluasi, forecast_ke_depan

BASE_DIR = Path(__file__).resolve().parent
# WIDI_TRANSACTIONS_CSV dipakai test_app.py untuk mensimulasikan CSV yang tidak lengkap
DATA_PATH = Path(os.environ.get("WIDI_TRANSACTIONS_CSV") or BASE_DIR / "data" / "transaksi_sintetis.csv")
REQUIRED_COLUMNS = {"tanggal", "layanan", "berat_kg", "jumlah_mesin", "total"}

st.set_page_config(page_title="Dashboard Analisis & Forecast - Widi Laundry Coin", layout="wide")

# Judul default Streamlit terlalu besar saat dibuka di HP/iframe mobile.
st.markdown(
    """
    <style>
      @media (max-width: 768px) {
        h1 { font-size: 1.35rem !important; line-height: 1.3 !important; }
        h2, h3 { font-size: 1.1rem !important; }
      }
    </style>
    """,
    unsafe_allow_html=True,
)

st.warning(
    "⚠️ **PERHATIAN: DATA SINTETIS** — Seluruh grafik, agregasi transaksi, dan hasil prediksi pada dashboard ini "
    "menggunakan dataset sintetis 120 hari untuk keperluan simulasi & evaluasi akademik (bukan data keuangan asli UMKM)."
)

st.title("Dashboard Analisis Transaksi & Forecast Order (7 Hari)")

uploaded_file = st.sidebar.file_uploader("Unggah CSV Transaksi (Opsional)", type=["csv"])

if uploaded_file is not None:
    df = pd.read_csv(uploaded_file)
    sumber = uploaded_file.name
else:
    df = pd.read_csv(DATA_PATH)
    sumber = "data/transaksi_sintetis.csv"

# Normalisasi nama kolom ke huruf kecil agar tahan perbedaan kapitalisasi
df.columns = [c.strip().lower() for c in df.columns]

missing_cols = REQUIRED_COLUMNS - set(df.columns)
if missing_cols:
    st.error(
        f"Format file CSV tidak lengkap! Kolom wajib yang kurang: {', '.join(sorted(missing_cols))}. "
        f"Pastikan file memiliki kolom: {', '.join(sorted(REQUIRED_COLUMNS))}."
    )
    st.stop()

df["tanggal"] = pd.to_datetime(df["tanggal"], errors="coerce")
for kolom in ("berat_kg", "jumlah_mesin", "total"):
    df[kolom] = pd.to_numeric(df[kolom], errors="coerce").fillna(0)
df = df.dropna(subset=["tanggal", "layanan"]).sort_values("tanggal")

if df.empty:
    st.error("File CSV tidak berisi baris transaksi yang valid (tanggal/layanan kosong).")
    st.stop()

# Sidebar: filter rentang tanggal
min_date, max_date = df["tanggal"].min().date(), df["tanggal"].max().date()
date_range = st.sidebar.date_input(
    "Filter Rentang Tanggal",
    value=(min_date, max_date),
    min_value=min_date,
    max_value=max_date,
)

if isinstance(date_range, tuple) and len(date_range) == 2:
    start_d, end_d = date_range
    if start_d > end_d:
        st.error("Rentang tanggal tidak valid: tanggal mulai lebih besar dari tanggal akhir.")
        st.stop()
    df_filtered = df[(df["tanggal"].dt.date >= start_d) & (df["tanggal"].dt.date <= end_d)]
else:
    # date_input mengembalikan 1 tanggal saat baru diklik; tampilkan semua dulu
    start_d, end_d = min_date, max_date
    df_filtered = df.copy()

# Sidebar: filter jenis layanan
layanan_options = ["Semua"] + sorted(df["layanan"].dropna().unique().tolist())
selected_layanan = st.sidebar.selectbox("Filter Jenis Layanan", layanan_options)
if selected_layanan != "Semua":
    df_filtered = df_filtered[df_filtered["layanan"] == selected_layanan]

st.caption(
    f"Sumber data: **{sumber}** (DATA SINTETIS) · {len(df_filtered):,} order · "
    f"{start_d} s.d. {end_d} · Layanan: {selected_layanan}"
)

# KPI Ringkasan
col1, col2, col3 = st.columns(3)
col1.metric("Total Order (Sintetis)", f"{len(df_filtered):,}")
col2.metric("Total Pendapatan (Sintetis)", f"Rp {df_filtered['total'].sum():,.0f}")
col3.metric("Total Pemakaian Mesin", f"{df_filtered['jumlah_mesin'].sum():,.0f} mesin")

# Tren Harian & Layanan Terlaris
st.subheader("Tren Jumlah Order Harian (Data Sintetis)")
daily_orders = (
    df_filtered.set_index("tanggal")
    .resample("D")
    .size()
    .reset_index(name="jumlah_order")
    .rename(columns={"tanggal": "date"})
)
daily_orders = daily_orders.sort_values("date").reset_index(drop=True)

st.line_chart(daily_orders.set_index("date")["jumlah_order"])

st.subheader("Layanan Terlaris (Data Sintetis)")
layanan_stats = (
    df_filtered.groupby("layanan")
    .agg(jumlah_order=("total", "size"), pendapatan=("total", "sum"))
    .sort_values("jumlah_order", ascending=False)
)
st.dataframe(layanan_stats, width="stretch")

# Pemodelan Forecast 7 Hari (Linear Regression vs Baseline Moving Average 7 Hari)
st.subheader("Forecast Jumlah Order 7 Hari ke Depan (Linear Regression vs Baseline)")

if len(daily_orders) < 2 * HORIZON:
    st.info("Minimal diperlukan 14 hari data harian untuk menjalankan evaluasi forecast 7 hari.")
else:
    harian = daily_orders.rename(columns={"date": "tanggal"})
    hari_latih = min(HARI_LATIH, len(harian) - HORIZON)
    hasil_uji = evaluasi(harian, hari_latih)
    mae_lr = mean_absolute_error(hasil_uji["aktual"], hasil_uji["linear_regression"])
    mae_lr_tanpa_hari = mean_absolute_error(hasil_uji["aktual"], hasil_uji["linear_regression_tanpa_hari"])
    mae_base = mean_absolute_error(hasil_uji["aktual"], hasil_uji["baseline_7hari"])

    m1, m2, m3, m4 = st.columns(4)
    m1.metric("MAE Linear Regression (+ Hari)", f"{mae_lr:.2f} order/hari")
    m2.metric("MAE Linear Regression (Tanpa Hari)", f"{mae_lr_tanpa_hari:.2f} order/hari")
    m3.metric("MAE Baseline Rata-Rata 7 Hari", f"{mae_base:.2f} order/hari")
    pengaruh_hari = mae_lr_tanpa_hari - mae_lr
    m4.metric("Pengaruh Fitur Hari (Penurunan MAE)", f"{pengaruh_hari:+.2f} order/hari")
    st.caption(
        "MAE = rata-rata selisih absolut antara prediksi dan aktual (order/hari); semakin kecil semakin baik. "
        "Pengaruh fitur hari mengukur selisih MAE tanpa fitur hari dikurangi MAE dengan fitur hari pada split waktu yang sama "
        f"(positif berarti fitur hari memperbaiki prediksi). Evaluasi dimulai setelah {hari_latih} hari latih "
        f"dan berjalan per blok {HORIZON} hari; setiap blok hanya memakai data sebelum tanggal prediksi."
    )

    depan = forecast_ke_depan(harian)
    future_dates = pd.DatetimeIndex(depan["tanggal"])
    future_preds = depan["prediksi_order"].to_numpy()
    baseline_val = harian["jumlah_order"].tail(HORIZON).mean()

    forecast_table = pd.DataFrame({
        "Tanggal Prediksi": future_dates.strftime("%Y-%m-%d"),
        "Prediksi Order (Linear Regression)": future_preds,
        "Baseline Rata-rata 7 Hari Terakhir": round(baseline_val, 1),
        "Keterangan": depan["sumber_data"],
    })
    st.dataframe(forecast_table, width="stretch")

    st.subheader("Perbandingan Order Aktual vs Prediksi (Data Sintetis)")
    chart_df = daily_orders.set_index("date")["jumlah_order"].rename("Aktual").to_frame()
    forecast_series = pd.Series(future_preds, index=future_dates, name="Prediksi 7 Hari (LR)")
    st.line_chart(chart_df.join(forecast_series, how="outer"))

st.divider()
st.caption(
    "Sumber: dataset sintetis Widi Laundry Coin (120 hari). Data bersifat sintetis dan bukan data pelanggan asli."
)
