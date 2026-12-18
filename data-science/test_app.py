"""Smoke test: jalankan app.py tanpa browser dan pastikan tidak ada exception.

Jalankan: python test_app.py
"""

import os
import tempfile
from pathlib import Path

import pandas as pd
from streamlit.testing.v1 import AppTest

from forecast.forecast_order import evaluasi, order_harian
from validasi_data import cek_semua

BASE_DIR = Path(__file__).resolve().parent
APP_PATH = BASE_DIR / "app.py"
CSV_PATH = BASE_DIR / "data" / "transaksi_sintetis.csv"


def main():
    # Skenario katalog terbaru: kuantitas sachet berbeda dari jumlah mesin.
    example = pd.read_csv(CSV_PATH, nrows=1).assign(
        layanan="Kering + Turunin", tipe_layanan="jasa_petugas", berat_kg=8.1, jumlah_mesin=2,
        harga_per_mesin=15000, jumlah_koin=2, sabun=True, pelembut=True,
        sabun_qty=3, pelembut_qty=1, biaya_tambahan=8000, total=38000,
    )
    assert not any(salah.any() for _, salah in cek_semua(example))
    print("OK: aturan katalog dan biaya sachet terbaru valid.")
    app = AppTest.from_file(str(APP_PATH), default_timeout=120)
    app.run()
    assert not app.exception, app.exception
    assert not app.error, [e.value for e in app.error]

    warnings = " ".join(w.value for w in app.warning)
    assert "DATA SINTETIS" in warnings, warnings

    labels = [m.label for m in app.metric]
    assert any("MAE Linear Regression (+ Hari)" in label for label in labels), labels
    assert any("MAE Linear Regression (Tanpa Hari)" in label for label in labels), labels
    assert any("MAE Baseline" in label for label in labels), labels
    assert any("Pengaruh Fitur Hari" in label for label in labels), labels

    uji = evaluasi(order_harian())
    assert {"tanggal", "aktual", "baseline_7hari", "linear_regression_tanpa_hari", "linear_regression"} <= set(uji.columns)
    assert len(uji) == 30 and not uji["linear_regression_tanpa_hari"].equals(uji["linear_regression"])
    print("OK: dashboard berjalan tanpa exception/error.")

    # Simulasi CSV tanpa kolom wajib -> harus muncul pesan kolom yang kurang
    sample = pd.read_csv(CSV_PATH, nrows=3).drop(columns=["jumlah_mesin"])
    with tempfile.TemporaryDirectory() as tmp:
        bad_csv = Path(tmp) / "transaksi_kurang_kolom.csv"
        sample.to_csv(bad_csv, index=False)
        os.environ["WIDI_TRANSACTIONS_CSV"] = str(bad_csv)
        try:
            bad_app = AppTest.from_file(str(APP_PATH), default_timeout=120)
            bad_app.run()
            messages = [e.value for e in bad_app.error]
            assert any("jumlah_mesin" in m for m in messages), messages
            print("OK: CSV tanpa kolom wajib ditolak dengan pesan kolom yang kurang.")
        finally:
            del os.environ["WIDI_TRANSACTIONS_CSV"]


if __name__ == "__main__":
    main()
