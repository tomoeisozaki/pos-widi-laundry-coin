"""
forecast_order.py - tugas 31: forecast jumlah order 7 hari ke depan (data SINTETIS)
Membandingkan tiga pendekatan pada split waktu yang sama dengan metrik MAE:
    - Baseline: rata-rata 7 hari terakhir
    - Linear Regression (tanpa hari): tren (hari ke-n) saja
    - Linear Regression (dengan hari): tren (hari ke-n) + fitur hari dalam seminggu.
Evaluasi memakai split berbasis waktu (90 hari latih, 30 hari uji) dengan
rolling origin : data uji di prediksi per blok 7 hari, dan setiap blok hanya memakai data SEBELUM blok itu.
Dengan begitu tidak ada data mas depan yang ikut dipakai ( tidak ada kebocoran data).
        python forecast_order.py
"""

from pathlib import Path
import matplotlib
matplotlib.use("Agg") # simpan grafik ke file tanpa membuka jendela
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error

FOLDER = Path(__file__).parent
FILE_DATA = FOLDER.parent / "data" / "transaksi_sintetis.csv"
HARI_LATIH = 90
HORIZON = 7

def order_harian() -> pd.DataFrame:
    """Jumlah order per tanggal; tanggal tanpa order tetap muncul dengan nilai 0."""
    d = pd.read_csv(FILE_DATA, parse_dates=["tanggal"])
    harian = d.groupby("tanggal").size()
    semua_tanggal = pd.date_range(harian.index.min(), harian.index.max(), freq="D")
    harian = harian.reindex(semua_tanggal, fill_value=0)
    return pd.DataFrame({"tanggal": harian.index, "jumlah_order": harian.values})

def fitur(tanggal: pd.Series, tanggal_awal: pd.Timestamp, pakai_hari: bool = True) -> pd.DataFrame:
    """Fitur yang SUDAH diketahui di masa depan: hari ke-n dan (opsional) hari dalam seminggu."""
    X = pd.DataFrame({"hari_ke": (tanggal - tanggal_awal).dt.days}).reset_index(drop=True)
    if not pakai_hari:
        return X
    hari = pd.Categorical(tanggal.dt.day_of_week, categories=range(7))
    dummies = pd.get_dummies(hari, prefix="hari", drop_first=True, dtype=int)
    return pd.concat([X, dummies.reset_index(drop=True)], axis=1)


def evaluasi(df: pd.DataFrame, hari_latih: int = HARI_LATIH) -> pd.DataFrame:
    """Rolling origin per blok 7 hari pada split waktu yang sama."""
    awal = df["tanggal"].iloc[0]
    hasil = []
    for mulai in range(hari_latih, len(df), HORIZON):
        lalu = df.iloc[:mulai]                         # hanya data sebelum blok
        blok = df.iloc[mulai:mulai + HORIZON]

        baseline = lalu["jumlah_order"].tail(7).mean()

        model_tren = LinearRegression().fit(fitur(lalu["tanggal"], awal, pakai_hari=False), lalu["jumlah_order"])
        prediksi_lr_tren = model_tren.predict(fitur(blok["tanggal"], awal, pakai_hari=False))

        model_hari = LinearRegression().fit(fitur(lalu["tanggal"], awal, pakai_hari=True), lalu["jumlah_order"])
        prediksi_lr_hari = model_hari.predict(fitur(blok["tanggal"], awal, pakai_hari=True))

        hasil.append(pd.DataFrame({
            "tanggal": blok["tanggal"].values,
            "aktual": blok["jumlah_order"].values,
            "baseline_7hari": np.round(baseline, 1),
            "linear_regression_tanpa_hari": np.round(prediksi_lr_tren, 1),
            "linear_regression": np.round(prediksi_lr_hari, 1),
        }))
    return pd.concat(hasil, ignore_index=True)


def forecast_ke_depan(df: pd.DataFrame) -> pd.DataFrame:
    """Latih ulang dengan SEMUA data, lalu prediksi 7 hari setelah tanggal terakhir."""
    awal = df["tanggal"].iloc[0]
    model = LinearRegression().fit(fitur(df["tanggal"], awal), df["jumlah_order"])
    besok = pd.Series(pd.date_range(df["tanggal"].iloc[-1] + pd.Timedelta(days=1), periods=HORIZON))
    return pd.DataFrame({
        "tanggal": besok.dt.date,
        "prediksi_order": np.maximum(0, np.round(model.predict(fitur(besok, awal)))).astype(int),
        "metode": "Linear Regression",
        "sumber_data": "SINTETIS",
    })


def gambar(df: pd.DataFrame, uji: pd.DataFrame, depan: pd.DataFrame):
    fig, ax = plt.subplots(figsize=(11, 4.5))
    ax.plot(df["tanggal"], df["jumlah_order"], color="#9aa0a6", lw=1, label="Aktual")
    ax.plot(uji["tanggal"], uji["baseline_7hari"], color="#e8710a", lw=1.5, label="Baseline rata-rata 7 hari")
    ax.plot(uji["tanggal"], uji["linear_regression_tanpa_hari"], color="#9334e6", lw=1.3, ls="-.", label="Linear Regression (tanpa hari)")
    ax.plot(uji["tanggal"], uji["linear_regression"], color="#1a73e8", lw=1.5, label="Linear Regression (dengan hari)")
    ax.plot(pd.to_datetime(depan["tanggal"]), depan["prediksi_order"], color="#1a73e8", lw=1.5,
            ls="--", label="Forecast 7 hari ke depan")
    ax.axvline(df["tanggal"].iloc[HARI_LATIH], color="#5f6368", ls=":", lw=1)
    ax.text(df["tanggal"].iloc[HARI_LATIH], ax.get_ylim()[1] * 0.95, "  mulai data uji", fontsize=9, color="#5f6368")
    ax.set_title("Jumlah order per hari Widi Laundry Coin Gatsu - DATA SINTETIS (bukan data asli UMKM)")
    ax.set_ylabel("Order per hari")
    ax.legend(loc="upper left", fontsize=9)
    fig.tight_layout()
    fig.savefig(FOLDER / "grafik_forecast.png", dpi=150)


def main():
    df = order_harian()
    uji = evaluasi(df)
    mae = {
        "Baseline rata-rata 7 hari": mean_absolute_error(uji["aktual"], uji["baseline_7hari"]),
        "Linear Regression (tanpa hari)": mean_absolute_error(uji["aktual"], uji["linear_regression_tanpa_hari"]),
        "Linear Regression (dengan hari)": mean_absolute_error(uji["aktual"], uji["linear_regression"]),
    }
    ringkas = pd.DataFrame({"metode": list(mae), "MAE": [round(v, 2) for v in mae.values()]})
    depan = forecast_ke_depan(df)

    uji.to_csv(FOLDER / "prediksi_uji.csv", index=False, encoding="utf-8")
    ringkas.to_csv(FOLDER / "hasil_evaluasi.csv", index=False, encoding="utf-8")
    depan.to_csv(FOLDER / "forecast_7_hari.csv", index=False, encoding="utf-8")
    gambar(df, uji, depan)

    print(f"Data: {len(df)} hari ({df['tanggal'].min():%d %b} s.d. {df['tanggal'].max():%d %b %Y}) | "
          f"latih {HARI_LATIH} hari, uji {len(uji)} hari\n")
    print(ringkas.to_string(index=False))
    selisih_hari = mae["Linear Regression (tanpa hari)"] - mae["Linear Regression (dengan hari)"]
    print(f"\nPengaruh fitur hari (MAE tanpa hari - dengan hari): {selisih_hari:+.2f} order/hari")
    terbaik = min(mae, key=mae.get)
    print(f"Metode terbaik (MAE terkecil): {terbaik}")
    print("\nForecast 7 hari ke depan (SINTETIS):")
    print(depan[["tanggal", "prediksi_order"]].to_string(index=False))


if __name__ == "__main__":
    main()
