"""Dashboard analisis transaksi & forecast order Widi Laundry Coin (DATA SINTETIS).

Jalankan: streamlit run app.py
"""

from pathlib import Path
import os

import numpy as np
import pandas as pd
import streamlit as st
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error

BASE_DIR = Path(__file__).resolve().parent
# WIDI_TRANSACTIONS_CSV dipakai test_app.py untuk mensimulasikan CSV yang tidak lengkap
DATA_PATH = Path(os.environ.get("WIDI_TRANSACTIONS_CSV") or BASE_DIR / "data" / "transaksi_sintetis.csv")
REQUIRED_COLUMNS = {"tanggal", "layanan", "berat_kg", "jumlah_mesin", "total"}
FORECAST_DAYS = 7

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

if len(daily_orders) < 14:
    st.info("Minimal diperlukan 14 hari data harian untuk menjalankan evaluasi forecast 7 hari.")
else:
    daily_orders["day_index"] = np.arange(len(daily_orders))

    train_df = daily_orders.iloc[:-FORECAST_DAYS]
    test_df = daily_orders.iloc[-FORECAST_DAYS:]

    # Model 1: Linear Regression
    lr = LinearRegression()
    lr.fit(train_df[["day_index"]], train_df["jumlah_order"])
    test_pred_lr = lr.predict(test_df[["day_index"]])
    mae_lr = mean_absolute_error(test_df["jumlah_order"], test_pred_lr)

    # Model 2: Baseline rata-rata 7 hari terakhir data latih
    baseline_val = train_df["jumlah_order"].tail(7).mean()
    test_pred_base = np.full(shape=len(test_df), fill_value=baseline_val)
    mae_base = mean_absolute_error(test_df["jumlah_order"], test_pred_base)

    m1, m2, m3 = st.columns(3)
    m1.metric("MAE Linear Regression (Uji 7 Hari)", f"{mae_lr:.2f} order/hari")
    m2.metric("MAE Baseline Rata-Rata 7 Hari", f"{mae_base:.2f} order/hari")
    selisih = mae_base - mae_lr
    m3.metric("Selisih MAE (Baseline - LR)", f"{selisih:+.2f}")
    st.caption(
        "MAE = rata-rata selisih absolut antara prediksi dan aktual (order/hari); semakin kecil semakin baik. "
        "Uji memakai 7 hari terakhir sebagai data uji, model dilatih pada hari-hari sebelumnya."
    )

    # Latih ulang pada seluruh data untuk memprediksi 7 hari ke depan
    lr.fit(daily_orders[["day_index"]], daily_orders["jumlah_order"])
    last_idx = daily_orders["day_index"].iloc[-1]
    last_date = daily_orders["date"].iloc[-1]

    future_indices = pd.DataFrame(
        {"day_index": np.arange(last_idx + 1, last_idx + 1 + FORECAST_DAYS)}
    )
    future_dates = pd.date_range(start=last_date + pd.Timedelta(days=1), periods=FORECAST_DAYS)
    future_preds = np.maximum(0, np.round(lr.predict(future_indices), 1))

    forecast_table = pd.DataFrame({
        "Tanggal Prediksi": future_dates.strftime("%Y-%m-%d"),
        "Prediksi Order (Linear Regression)": future_preds,
        "Baseline Rata-rata 7 Hari (data latih)": round(baseline_val, 1),
        "Keterangan": ["Data Sintetis"] * FORECAST_DAYS,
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
