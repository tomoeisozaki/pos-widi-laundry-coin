import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Col, Form, Modal, Row, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import DateRangePicker from '../components/DateRangePicker';
import FormalInvoiceCard from '../components/FormalInvoiceCard';
import { DownloadIcon } from '../components/Icons';
import { formatRupiah, formatShortDate, formatShortRupiah } from '../utils/format';

function getDateOffset(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

const STREAMLIT_URL = import.meta.env.VITE_STREAMLIT_URL || 'http://localhost:8501/?embed=true';
const HISTORY_PAGE_SIZE = 10;

function getPaymentBadgeClass(status) {
  return status === 'Lunas' ? 'widi-badge widi-badge--ocean' : 'widi-badge widi-badge--amber';
}

function getLaundryBadgeClass(status) {
  if (status === 'Siap diambil' || status === 'Sudah diambil') return 'widi-badge widi-badge--ocean';
  if (status === 'Dicuci' || status === 'Dikeringkan') return 'widi-badge widi-badge--info';
  if (status === 'Dilipat') return 'widi-badge widi-badge--amber';
  return 'widi-badge widi-badge--neutral';
}

export default function LaporanPage() {
  const [preset, setPreset] = useState('bulan'); // 'hari' | '7hari' | 'bulan' | 'semua' | 'custom'
  const [fromDate, setFromDate] = useState(getDateOffset(30));
  const [toDate, setToDate] = useState(getDateOffset(0));
  const [report, setReport] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [dashboardStatus, setDashboardStatus] = useState('loading');
  const [reviewsSummary, setReviewsSummary] = useState({ total: 0, positif: 0, negatif: 0, belum_dianalisis: 0, belum_dibalas: 0 });
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState('');
  const [reviewFilter, setReviewFilter] = useState('all');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [editingReplyId, setEditingReplyId] = useState(null);
  const [replyingId, setReplyingId] = useState(null);
  const [replyError, setReplyError] = useState('');

  const [historyQuery, setHistoryQuery] = useState('');
  const [historyPayment, setHistoryPayment] = useState('all');
  const [historyPage, setHistoryPage] = useState(1);
  const [notaOrder, setNotaOrder] = useState(null);

  const isRangeInvalid = Boolean(fromDate && toDate && fromDate > toDate);

  const checkDashboard = useCallback(async () => {
    setDashboardStatus('loading');
    try {
      const response = await api.getDashboardHealth();
      setDashboardStatus(response.data.available ? 'ready' : 'unavailable');
    } catch {
      setDashboardStatus('unavailable');
    }
  }, []);

  const loadReviews = useCallback(async () => {
    setReviewsLoading(true);
    setReviewsError('');
    try {
      const response = await api.getReviews();
      setReviewsSummary(response.data?.summary || { total: 0, positif: 0, negatif: 0, belum_dianalisis: 0, belum_dibalas: 0 });
      setReviews(response.data?.reviews || []);
    } catch (err) {
      setReviewsError(err.message || 'Gagal memuat rangkuman ulasan.');
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkDashboard();
    loadReviews();
  }, [checkDashboard, loadReviews]);

  async function handleReplySubmit(event, reviewId) {
    event.preventDefault();
    const text = (replyDrafts[reviewId] || '').trim();
    if (!text) return;
    setReplyingId(reviewId);
    setReplyError('');
    try {
      const response = await api.replyReview(reviewId, text);
      const updated = response.data;
      setReviews((prev) => {
        const next = prev.map((item) => (item.id === reviewId ? updated : item));
        setReviewsSummary((s) => ({ ...s, belum_dibalas: next.filter((r) => !r.owner_reply).length }));
        return next;
      });
      setEditingReplyId(null);
    } catch (err) {
      setReplyError(err.message || 'Gagal menyimpan balasan.');
    } finally {
      setReplyingId(null);
    }
  }

  const filteredReviews = useMemo(() => {
    if (reviewFilter === 'positif') return reviews.filter((r) => r.sentiment === 'positif');
    if (reviewFilter === 'negatif') return reviews.filter((r) => r.sentiment === 'negatif');
    if (reviewFilter === 'unreplied') return reviews.filter((r) => !r.owner_reply);
    return reviews;
  }, [reviews, reviewFilter]);

  const loadReport = useCallback(async (fromVal, toVal) => {
    setLoading(true);
    setError('');
    try {
      const [reportRes, ordersRes] = await Promise.all([
        api.getReports(fromVal, toVal),
        api.getOrders({ from: fromVal, to: toVal })
      ]);
      setReport(reportRes.data);
      setOrders(ordersRes.data || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat laporan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isRangeInvalid) {
      setLoading(false);
      setReport(null);
      setOrders([]);
      setError('');
      return;
    }
    loadReport(fromDate, toDate);
  }, [fromDate, toDate, isRangeInvalid, loadReport]);

  async function handleExportCsv() {
    if (isRangeInvalid) {
      setError('Rentang tanggal tidak valid: tanggal awal tidak boleh melebihi tanggal akhir.');
      return;
    }
    setError('');
    setExporting(true);
    try {
      const blob = await api.downloadReportCsv(fromDate, toDate);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'laporan-widi-laundry.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || 'Gagal mengunduh laporan CSV.');
    } finally {
      setExporting(false);
    }
  }

  function handlePreset(nextPreset) {
    setPreset(nextPreset);
    const today = getDateOffset(0);
    if (nextPreset === 'hari') {
      setFromDate(today);
      setToDate(today);
    } else if (nextPreset === '7hari') {
      setFromDate(getDateOffset(6));
      setToDate(today);
    } else if (nextPreset === 'bulan') {
      setFromDate(getDateOffset(30));
      setToDate(today);
    } else if (nextPreset === 'semua') {
      setFromDate('');
      setToDate('');
    }
  }

  useEffect(() => {
    setHistoryPage(1);
  }, [historyQuery, historyPayment]);

  const historyFiltered = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();

    return orders
      .filter((order) => {
        const matchSearch =
          !q ||
          order.no_order.toLowerCase().includes(q) ||
          order.customer_name.toLowerCase().includes(q);
        if (!matchSearch) return false;
        return historyPayment === 'all' || order.payment_status === historyPayment;
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [orders, historyQuery, historyPayment]);

  const historyTotalPages = Math.max(1, Math.ceil(historyFiltered.length / HISTORY_PAGE_SIZE));
  const historyCurrentPage = Math.min(historyPage, historyTotalPages);
  const historyPageItems = historyFiltered.slice(
    (historyCurrentPage - 1) * HISTORY_PAGE_SIZE,
    historyCurrentPage * HISTORY_PAGE_SIZE
  );
  const historyStart = historyFiltered.length === 0 ? 0 : (historyCurrentPage - 1) * HISTORY_PAGE_SIZE + 1;
  const historyEnd = Math.min(historyCurrentPage * HISTORY_PAGE_SIZE, historyFiltered.length);

  const dailySeries = report?.dailySeries || [];
  const maxDailyRevenue = Math.max(1, ...dailySeries.map((d) => d.revenue));
  const topServices = report?.topServices || [];
  const maxServiceRevenue = Math.max(1, ...topServices.map((s) => s.revenue));
  const paymentBreakdown = report?.paymentBreakdown || [];

  return (
    <div>
      <div className="mb-3">
        <div className="widi-breadcrumb">WIDI LAUNDRY / LAPORAN</div>
        <h1 className="widi-page-title">Laporan</h1>
        <div className="widi-subtitle">Pantau pendapatan dan aktivitas cucian berdasarkan periode terpilih.</div>
      </div>

      <div className="widi-filter-bar mb-4">
        <div className="widi-filter-row">
          <div className="widi-card widi-filter-pills d-none d-md-inline-flex">
            {[
              { id: 'hari', label: 'Hari ini' },
              { id: '7hari', label: '7 hari' },
              { id: 'bulan', label: 'Bulan ini' },
              { id: 'semua', label: 'Semua' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePreset(p.id)}
                className={`widi-filter-pill${preset === p.id ? ' is-active' : ''}`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Mobile: dropdown periode di samping kotak tanggal dan tombol ekspor */}
          <Form.Label htmlFor="report-preset" className="visually-hidden">
            Filter periode
          </Form.Label>
          <Form.Select
            id="report-preset"
            className="form-select widi-input widi-filter-preset d-md-none"
            value={preset}
            onChange={(e) => handlePreset(e.target.value)}
          >
            <option value="hari">Hari ini</option>
            <option value="7hari">7 hari</option>
            <option value="bulan">Bulan ini</option>
            <option value="semua">Semua</option>
            {preset === 'custom' && <option value="custom">Rentang khusus</option>}
          </Form.Select>

          {/* Satu kolom rentang tanggal; pop-up kalender menangani pilihan mulai & selesai */}
          <DateRangePicker
            from={fromDate}
            to={toDate}
            onChange={({ from, to }) => {
              setPreset('custom');
              setFromDate(from);
              setToDate(to);
            }}
          />
        </div>

        <button
          type="button"
          disabled={isRangeInvalid || exporting}
          onClick={handleExportCsv}
          className="btn-widi-outline widi-export-btn"
        >
          <DownloadIcon size={16} />
          <span className="d-none d-md-inline">{exporting ? 'Menyiapkan...' : 'Export CSV'}</span>
          <span className="d-md-none">{exporting ? '...' : 'Ekspor'}</span>
        </button>
      </div>

      {isRangeInvalid && (
        <Alert variant="warning" className="mb-4">
          Rentang tanggal tidak valid: tanggal awal tidak boleh melebihi tanggal akhir.
        </Alert>
      )}

      {error && (
        <Alert variant="danger" className="mb-4">
          {error}
        </Alert>
      )}

      {loading ? (
        <div className="widi-card widi-loading">
          <Spinner animation="border" role="status" />
          <p className="mt-3 mb-0" style={{ color: 'var(--text-muted)' }}>
            Menghitung ringkasan laporan...
          </p>
        </div>
      ) : !error && report && report.totalOrders === 0 ? (
        <div className="widi-card text-center py-5">
          <h2 className="h5 fw-bold mb-2">Belum ada transaksi pada rentang ini</h2>
          <p className="mb-0" style={{ color: 'var(--text-muted)' }}>
            Ubah rentang tanggal untuk melihat transaksi pada periode lain.
          </p>
        </div>
      ) : (
        !error &&
        report && (
          <div className="d-flex flex-column gap-4 widi-fade-in">
            {/* 4 KPI cards */}
            <Row className="g-3">
              <Col xs={6} lg={3}>
                <div className="widi-card widi-kpi h-100">
                  <div className="small mb-1" style={{ color: 'var(--text-muted)' }}>
                    Total pendapatan
                  </div>
                  <div className="widi-kpi-value" style={{ color: 'var(--ocean-primary)' }}>
                    {formatShortRupiah(report.totalRevenue)}
                  </div>
                  <div className="small mt-1" style={{ color: 'var(--text-muted)' }}>
                    Lunas: {formatRupiah(report.paidRevenue)}
                  </div>
                </div>
              </Col>
              <Col xs={6} lg={3}>
                <div className="widi-card widi-kpi h-100">
                  <div className="small mb-1" style={{ color: 'var(--text-muted)' }}>
                    Total transaksi
                  </div>
                  <div className="widi-kpi-value" style={{ color: 'var(--ocean-primary)' }}>
                    {report.totalOrders}
                  </div>
                  <div className="small mt-1" style={{ color: 'var(--text-muted)' }}>
                    Periode terpilih
                  </div>
                </div>
              </Col>
              <Col xs={6} lg={3}>
                <div className="widi-card widi-kpi h-100">
                  <div className="small mb-1" style={{ color: 'var(--text-muted)' }}>
                    Berat cucian
                  </div>
                  <div className="widi-kpi-value" style={{ color: 'var(--ocean-primary)' }}>
                    {report.totalWeightKg} kg
                  </div>
                  <div className="small mt-1" style={{ color: 'var(--text-muted)' }}>
                    Total berat ditimbang
                  </div>
                </div>
              </Col>
              <Col xs={6} lg={3}>
                <div className="widi-card widi-kpi h-100">
                  <div className="small mb-1" style={{ color: 'var(--text-muted)' }}>
                    Rata-rata transaksi
                  </div>
                  <div className="widi-kpi-value" style={{ color: 'var(--ocean-primary)' }}>
                    {formatShortRupiah(report.avgOrderValue)}
                  </div>
                  <div className="small mt-1" style={{ color: 'var(--text-muted)' }}>
                    Per order
                  </div>
                </div>
              </Col>
            </Row>

            {/* Daily chart + Top services */}
            <Row className="g-3">
              <Col lg={7}>
                <section className="widi-card h-100">
                  <h2 className="h6 fw-bold mb-1">Pendapatan harian</h2>
                  <p className="small mb-4" style={{ color: 'var(--text-muted)' }}>
                    Pemasukan kotor per tanggal pada periode aktif
                  </p>

                  <div
                    className="d-flex align-items-end gap-2 gap-md-3 pt-3"
                    style={{ height: '220px', overflowX: 'auto' }}
                  >
                    {dailySeries.map((day) => {
                      const heightPct = Math.max(8, Math.round((day.revenue / maxDailyRevenue) * 100));
                      return (
                        <div
                          key={day.date}
                          className="d-flex flex-column align-items-center justify-content-end h-100 flex-grow-1"
                          style={{ minWidth: '46px' }}
                        >
                          <div className="small fw-semibold mb-1" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {formatShortRupiah(day.revenue)}
                          </div>
                          <div
                            title={`${day.date}: ${formatRupiah(day.revenue)} (${day.orders} order)`}
                            style={{
                              width: '100%',
                              maxWidth: '40px',
                              height: `${heightPct}%`,
                              backgroundColor: 'var(--ocean-primary)',
                              borderRadius: '8px 8px 4px 4px'
                            }}
                          />
                          <div className="small mt-2" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {day.date.slice(5)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </Col>

              <Col lg={5}>
                <section className="widi-card h-100">
                  <h2 className="h6 fw-bold mb-3">Layanan terlaris</h2>
                  <div className="d-flex flex-column gap-3">
                    {topServices.map((svc) => {
                      const pct = Math.round((svc.revenue / maxServiceRevenue) * 100);
                      return (
                        <div key={svc.name}>
                          <div className="d-flex justify-content-between small mb-1">
                            <span className="fw-medium">
                              {svc.name} ({svc.count})
                            </span>
                            <span className="fw-bold">{formatRupiah(svc.revenue)}</span>
                          </div>
                          <div
                            style={{
                              height: '8px',
                              borderRadius: '999px',
                              backgroundColor: 'var(--bg-subtle)',
                              overflow: 'hidden'
                            }}
                          >
                            <div
                              style={{
                                width: `${pct}%`,
                                height: '100%',
                                backgroundColor: 'var(--ocean-primary)',
                                borderRadius: '999px'
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </Col>
            </Row>

            {/* Payment method stacked bar */}
            <section className="widi-card">
              <h2 className="h6 fw-bold mb-3">Metode pembayaran</h2>
              <div
                className="d-flex overflow-hidden mb-3"
                style={{ height: '12px', borderRadius: '999px', backgroundColor: 'var(--bg-subtle)' }}
              >
                {paymentBreakdown.map((item) => {
                  const color =
                    item.method === 'Tunai'
                      ? 'var(--ocean-primary)'
                      : item.method === 'QRIS'
                        ? '#5fa8bd'
                        : '#d9a45b';
                  return (
                    <div
                      key={item.method}
                      style={{ width: `${item.percentage}%`, backgroundColor: color }}
                      title={`${item.method}: ${item.percentage}%`}
                    />
                  );
                })}
              </div>
              <div className="d-flex flex-wrap gap-4 small">
                {paymentBreakdown.map((item) => {
                  const color =
                    item.method === 'Tunai'
                      ? 'var(--ocean-primary)'
                      : item.method === 'QRIS'
                        ? '#5fa8bd'
                        : '#d9a45b';
                  return (
                    <div key={item.method} className="d-flex align-items-center gap-2">
                      <span
                        style={{
                          width: '10px',
                          height: '10px',
                          borderRadius: '50%',
                          backgroundColor: color,
                          display: 'inline-block'
                        }}
                      />
                      <span>
                        {item.method} <strong>{item.percentage}%</strong> ({item.count})
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Full transaction history */}
            <section className="widi-card" aria-labelledby="report-history-title">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                  <h2 id="report-history-title" className="h6 fw-bold mb-1">
                    Riwayat Transaksi
                  </h2>
                  <div className="small" style={{ color: 'var(--text-muted)' }}>
                    Transaksi pada periode aktif. Cari nota atau saring status bayar.
                  </div>
                </div>
                <span className="widi-badge widi-badge--ocean">{historyFiltered.length} transaksi</span>
              </div>

              <Row className="g-2 mb-3">
                <Col md={8}>
                  <Form.Label htmlFor="report-history-search" className="visually-hidden">
                    Cari nomor nota atau nama pelanggan
                  </Form.Label>
                  <Form.Control
                    id="report-history-search"
                    type="search"
                    className="widi-input"
                    placeholder="Cari nomor nota atau nama pelanggan"
                    value={historyQuery}
                    onChange={(e) => setHistoryQuery(e.target.value)}
                  />
                </Col>
                <Col md={4}>
                  <Form.Label htmlFor="report-history-payment" className="visually-hidden">
                    Filter status bayar
                  </Form.Label>
                  <Form.Select
                    id="report-history-payment"
                    className="widi-input"
                    value={historyPayment}
                    onChange={(e) => setHistoryPayment(e.target.value)}
                  >
                    <option value="all">Semua status bayar</option>
                    <option value="Lunas">Lunas</option>
                    <option value="Belum bayar">Belum bayar</option>
                  </Form.Select>
                </Col>
              </Row>

              {historyFiltered.length === 0 ? (
                <div className="text-center py-4 small" style={{ color: 'var(--text-muted)' }}>
                  Tidak ada transaksi yang cocok dengan filter ini.
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead>
                      <tr className="small" style={{ color: 'var(--text-muted)' }}>
                        <th>Tanggal</th>
                        <th>No. Nota</th>
                        <th>Pelanggan</th>
                        <th>Layanan</th>
                        <th className="text-end">Total</th>
                        <th>Status Bayar</th>
                        <th>Status Cucian</th>
                        <th className="text-end">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyPageItems.map((ord) => (
                        <tr key={ord.id}>
                          <td className="small">{formatShortDate(ord.created_at)}</td>
                          <td className="small fw-semibold">
                            <Link
                              to={`/invoice/${ord.invoice_token}`}
                              className="text-decoration-none"
                              style={{ color: 'var(--ocean-primary)' }}
                            >
                              {ord.no_order}
                            </Link>
                          </td>
                          <td className="small">{ord.customer_name}</td>
                          <td className="small">
                            {ord.layanan} ({ord.berat_kg} kg)
                          </td>
                          <td className="small fw-semibold text-end">{formatRupiah(ord.total)}</td>
                          <td>
                            <span className={getPaymentBadgeClass(ord.payment_status)}>
                              {ord.payment_status}
                            </span>
                          </td>
                          <td>
                            <span className={getLaundryBadgeClass(ord.status)}>{ord.status}</span>
                          </td>
                          <td className="text-end">
                            <button
                              type="button"
                              onClick={() => setNotaOrder(ord)}
                              className="btn-widi-outline py-1 px-2 small"
                            >
                              Lihat Nota
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3">
                <span className="small" style={{ color: 'var(--text-muted)' }}>
                  {historyFiltered.length === 0 ? (
                    'Menampilkan 0 dari 0'
                  ) : (
                    <>
                      Menampilkan <strong>{historyStart}–{historyEnd}</strong> dari{' '}
                      <strong>{historyFiltered.length}</strong>
                    </>
                  )}
                </span>
                <div className="d-flex align-items-center gap-2">
                  <button
                    type="button"
                    className="widi-pagination-btn"
                    disabled={historyCurrentPage <= 1}
                    onClick={() => setHistoryPage(historyCurrentPage - 1)}
                  >
                    Sebelumnya
                  </button>
                  <span
                    className="small fw-semibold"
                    style={{ color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}
                  >
                    {historyCurrentPage} / {historyTotalPages}
                  </span>
                  <button
                    type="button"
                    className="widi-pagination-btn"
                    disabled={historyCurrentPage >= historyTotalPages}
                    onClick={() => setHistoryPage(historyCurrentPage + 1)}
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            </section>
          </div>
        )
      )}

      <section className="widi-card mt-4" aria-labelledby="ulasan-sentimen">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
          <div>
            <h2 id="ulasan-sentimen" className="h6 fw-bold mb-1">Rangkuman Ulasan &amp; Sentimen Pelanggan</h2>
            <p className="small text-muted mb-0">
              Ulasan dikirim pelanggan dari tautan invoice. Sentimen diklasifikasikan otomatis oleh model AI sintetis sebagai perkiraan.
            </p>
          </div>
          <button type="button" className="btn-widi-outline py-1 px-2 small" onClick={loadReviews} disabled={reviewsLoading}>
            Muat ulang
          </button>
        </div>

        <Row className="g-2 mb-3">
          <Col xs={6} md={3}>
            <div className="widi-subtle-box h-100">
              <div className="small" style={{ color: 'var(--text-muted)' }}>Total Ulasan</div>
              <div className="h5 fw-bold mb-0">{reviewsSummary.total}</div>
            </div>
          </Col>
          <Col xs={6} md={3}>
            <div className="widi-subtle-box h-100">
              <div className="small" style={{ color: 'var(--text-muted)' }}>Sentimen Positif</div>
              <div className="h5 fw-bold mb-0" style={{ color: 'var(--ocean-700, #0d6efd)' }}>
                {reviewsSummary.positif}
                {reviewsSummary.total > 0 ? ` (${Math.round((reviewsSummary.positif / reviewsSummary.total) * 100)}%)` : ''}
              </div>
            </div>
          </Col>
          <Col xs={6} md={3}>
            <div className="widi-subtle-box h-100">
              <div className="small" style={{ color: 'var(--text-muted)' }}>Sentimen Negatif</div>
              <div className="h5 fw-bold mb-0" style={{ color: 'var(--danger, #dc3545)' }}>
                {reviewsSummary.negatif}
                {reviewsSummary.total > 0 ? ` (${Math.round((reviewsSummary.negatif / reviewsSummary.total) * 100)}%)` : ''}
              </div>
            </div>
          </Col>
          <Col xs={6} md={3}>
            <div className="widi-subtle-box h-100">
              <div className="small" style={{ color: 'var(--text-muted)' }}>Belum Dibalas</div>
              <div className="h5 fw-bold mb-0">{reviewsSummary.belum_dibalas}</div>
            </div>
          </Col>
        </Row>

        <div className="d-flex flex-wrap gap-2 mb-3">
          {[
            ['all', `Semua (${reviews.length})`],
            ['positif', `Positif (${reviewsSummary.positif})`],
            ['negatif', `Negatif (${reviewsSummary.negatif})`],
            ['unreplied', `Belum dibalas (${reviewsSummary.belum_dibalas})`]
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setReviewFilter(key)}
              className={`btn-widi-choice py-1 px-3 small ${reviewFilter === key ? 'is-selected' : ''}`}
            >
              {label}
            </button>
          ))}
        </div>

        {reviewsError && <Alert variant="warning" className="mb-3">{reviewsError}</Alert>}
        {replyError && <Alert variant="warning" className="mb-3">{replyError}</Alert>}

        {reviewsLoading ? (
          <div className="small text-muted py-2">Memuat ulasan pelanggan...</div>
        ) : filteredReviews.length === 0 ? (
          <div className="widi-subtle-box small text-muted">
            {reviews.length === 0
              ? 'Belum ada ulasan masuk dari pelanggan. Ulasan akan muncul setelah pelanggan mengisi form di tautan invoice.'
              : 'Tidak ada ulasan pada filter ini.'}
          </div>
        ) : (
          <div className="d-flex flex-column gap-3">
            {filteredReviews.map((item) => {
              const isEditing = editingReplyId === item.id;
              const badgeClass =
                item.sentiment === 'positif'
                  ? 'widi-badge--ocean'
                  : item.sentiment === 'negatif'
                    ? 'widi-badge--danger'
                    : 'widi-badge--neutral';
              const sentimentLabel =
                item.sentiment === 'positif'
                  ? 'Positif'
                  : item.sentiment === 'negatif'
                    ? 'Negatif'
                    : 'Belum dianalisis';

              return (
                <div key={item.id} className="widi-subtle-box">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <span className="fw-semibold small">{item.customer_name}</span>
                      <span className="small" style={{ color: 'var(--text-muted)' }}>
                        · {item.no_order} · {item.layanan}
                      </span>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <span className={`widi-badge ${badgeClass}`}>
                        {sentimentLabel}
                        {Number.isFinite(item.confidence) ? ` (${Math.round(item.confidence * 100)}%)` : ''}
                      </span>
                      <span className="small" style={{ color: 'var(--text-muted)' }}>
                        {formatShortDate(item.created_at)}
                      </span>
                    </div>
                  </div>
                  <p className="small mb-2">{item.review_text}</p>

                  {item.owner_reply && !isEditing ? (
                    <div className="pt-2 border-top d-flex flex-wrap justify-content-between align-items-start gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="small">
                        <span className="fw-semibold">Balasan Owner: </span>
                        <span>{item.owner_reply}</span>
                        {item.replied_at && (
                          <span className="ms-2" style={{ color: 'var(--text-muted)' }}>
                            ({formatShortDate(item.replied_at)})
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn-widi-outline py-1 px-2 small"
                        onClick={() => {
                          setEditingReplyId(item.id);
                          setReplyDrafts((prev) => ({ ...prev, [item.id]: item.owner_reply || '' }));
                          setReplyError('');
                        }}
                      >
                        Ubah balasan
                      </button>
                    </div>
                  ) : (
                    <Form onSubmit={(e) => handleReplySubmit(e, item.id)} className="pt-2 border-top" style={{ borderColor: 'var(--border-subtle)' }}>
                      <Form.Group controlId={`reply-${item.id}`} className="mb-2">
                        <Form.Control
                          as="textarea"
                          rows={2}
                          maxLength={500}
                          required
                          disabled={replyingId === item.id}
                          value={replyDrafts[item.id] ?? ''}
                          placeholder="Tulis balasan Owner untuk ditampilkan di halaman nota pelanggan..."
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                        />
                      </Form.Group>
                      <div className="d-flex gap-2">
                        <button
                          type="submit"
                          className="btn-widi-primary py-1 px-3 small"
                          disabled={replyingId === item.id || !(replyDrafts[item.id] || '').trim()}
                        >
                          {replyingId === item.id ? 'Menyimpan...' : 'Kirim Balasan'}
                        </button>
                        {isEditing && (
                          <button
                            type="button"
                            className="btn-widi-outline py-1 px-3 small"
                            onClick={() => setEditingReplyId(null)}
                          >
                            Batal
                          </button>
                        )}
                      </div>
                    </Form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="widi-card mt-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <h2 className="h6 fw-bold mb-1">Analisis Data Sintetis &amp; Forecast 7 Hari (Streamlit)</h2>
            <div className="small" style={{ color: 'var(--text-muted)' }}>
              Dashboard berjalan terpisah dan memakai dataset sintetis untuk simulasi akademik, bukan data keuangan asli.
            </div>
          </div>
          <a
            href={STREAMLIT_URL}
            target="_blank"
            rel="noreferrer"
            className="btn-widi-outline text-decoration-none"
          >
            Buka di tab baru
          </a>
        </div>
        {dashboardStatus === 'loading' && <p className="small text-muted" role="status">Memeriksa ketersediaan dashboard...</p>}
        {dashboardStatus === 'unavailable' && (
          <Alert variant="warning" className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-0">
            <span>Dashboard belum bisa dimuat. Layanan mungkin sedang dinyalakan kembali.</span>
            <button type="button" className="btn-widi-outline" onClick={checkDashboard}>Coba lagi</button>
          </Alert>
        )}
        {dashboardStatus === 'ready' && <iframe
          src={STREAMLIT_URL}
          title="Dashboard Analisis Widi Laundry Coin"
          loading="lazy"
          style={{
            width: '100%',
            height: '720px',
            border: '1px solid var(--border-subtle)',
            borderRadius: '8px',
            backgroundColor: 'var(--bg-card)'
          }}
        />}
      </section>

      <Modal
        show={Boolean(notaOrder)}
        onHide={() => setNotaOrder(null)}
        centered
        size="xl"
        scrollable
        dialogClassName="widi-nota-modal"
      >
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title className="h6 fw-bold mb-0">
            Pratinjau Nota {notaOrder?.no_order || ''}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {notaOrder && <FormalInvoiceCard invoice={notaOrder} />}
        </Modal.Body>
        <Modal.Footer className="border-0 pt-0">
          <button type="button" className="btn-widi-outline" onClick={() => setNotaOrder(null)}>
            Tutup
          </button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
