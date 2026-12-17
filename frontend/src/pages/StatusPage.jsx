import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Col, Form, Modal, Row, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { CalendarIcon, SearchIcon, WhatsAppIcon } from '../components/Icons';
import { buildWhatsappMessage, formatRupiah, formatTimeIndo, normalizeWaPhone } from '../utils/format';

const FILTER_TABS = [
  'Semua aktif',
  'Diterima',
  'Dicuci',
  'Dikeringkan',
  'Dilipat',
  'Siap diambil',
  'Perlu perhatian',
  'Sudah diambil'
];

function localDateKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function pickupTimestamp(order) {
  if (order.picked_up_at) return order.picked_up_at;
  if (order.updated_at) return order.updated_at;
  const history = order.status_history || [];
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i].status === 'Sudah diambil') return history[i].timestamp;
  }
  return order.created_at;
}

function getStatusBadgeClass(status) {
  if (status === 'Siap diambil' || status === 'Sudah diambil') return 'widi-badge widi-badge--ocean';
  if (status === 'Dicuci' || status === 'Dikeringkan') return 'widi-badge widi-badge--info';
  if (status === 'Dilipat') return 'widi-badge widi-badge--amber';
  return 'widi-badge widi-badge--neutral';
}

function getNextStageLabel(nextStatus) {
  switch (nextStatus) {
    case 'Dicuci':
      return 'Mulai cuci';
    case 'Dikeringkan':
      return 'Mulai pengeringan';
    case 'Dilipat':
      return 'Lanjut lipat';
    case 'Siap diambil':
      return 'Tandai siap diambil';
    case 'Sudah diambil':
      return 'Tandai sudah diambil';
    default:
      return nextStatus;
  }
}

export default function StatusPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('Semua aktif');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState('');
  const [actionError, setActionError] = useState('');
  const [archiveLimit, setArchiveLimit] = useState(12);
  const [todayKey, setTodayKey] = useState(() => localDateKey(new Date()));

  const [historyModalOrder, setHistoryModalOrder] = useState(null);
  const [payModalOrder, setPayModalOrder] = useState(null);
  const [payMethod, setPayMethod] = useState('QRIS');
  const [paying, setPaying] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getOrders();
      setOrders(res.data || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar cucian.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    setArchiveLimit(12);
  }, [activeTab, searchQuery]);

  useEffect(() => {
    let timer;
    function scheduleMidnightRefresh() {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(() => {
        setTodayKey(localDateKey(new Date()));
        scheduleMidnightRefresh();
      }, nextMidnight.getTime() - now.getTime() + 1000);
    }
    scheduleMidnightRefresh();
    return () => window.clearTimeout(timer);
  }, []);

  const nowIso = new Date().toISOString();

  const counts = useMemo(() => {
    const active = orders.filter((o) => o.status !== 'Sudah diambil');
    return {
      'Semua aktif': active.length,
      Diterima: active.filter((o) => o.status === 'Diterima').length,
      Dicuci: active.filter((o) => o.status === 'Dicuci').length,
      Dikeringkan: active.filter((o) => o.status === 'Dikeringkan' || o.status === 'Dilipat').length,
      'Siap diambil': active.filter((o) => o.status === 'Siap diambil').length,
      'Perlu perhatian': active.filter(
        (o) => o.payment_status === 'Belum bayar' || (o.estimated_ready_at && o.estimated_ready_at < nowIso)
      ).length
    };
  }, [orders, nowIso]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const matchSearch =
        !q ||
        o.no_order.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q);
      if (!matchSearch) return false;

      if (activeTab === 'Semua aktif') return o.status !== 'Sudah diambil';
      if (activeTab === 'Perlu perhatian') {
        return (
          o.status !== 'Sudah diambil' &&
          (o.payment_status === 'Belum bayar' || (o.estimated_ready_at && o.estimated_ready_at < nowIso))
        );
      }
      if (activeTab === 'Sudah diambil') {
        return o.status === 'Sudah diambil' && localDateKey(pickupTimestamp(o)) === todayKey;
      }
      return o.status === activeTab;
    });
  }, [orders, activeTab, searchQuery, nowIso, todayKey]);

  const visibleOrders = useMemo(() => {
    if (activeTab !== 'Sudah diambil') return filteredOrders;
    return [...filteredOrders]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, archiveLimit);
  }, [filteredOrders, activeTab, archiveLimit]);

  async function handleAdvanceStage(order) {
    const pipeline = order.status_pipeline || ['Diterima', 'Dicuci', 'Dikeringkan', 'Siap diambil', 'Sudah diambil'];
    const currentIdx = pipeline.indexOf(order.status);
    const nextStatus = pipeline[currentIdx + 1];
    if (!nextStatus) return;

    setBusyId(order.id);
    setActionError('');
    try {
      const res = await api.updateOrderStatus(order.id, { status: nextStatus });
      setOrders((prev) => prev.map((item) => (item.id === order.id ? res.data : item)));
    } catch (err) {
      setActionError(err instanceof TypeError
        ? 'Status cucian belum bisa dikonfirmasi. Muat ulang daftar lalu cek status sebelum mencoba lagi.'
        : err.message || 'Gagal memperbarui status cucian.');
    } finally {
      setBusyId('');
    }
  }

  async function handleConfirmPayment() {
    if (!payModalOrder) return;
    setPaying(true);
    setActionError('');
    try {
      const res = await api.confirmPayment(payModalOrder.id, { metode_bayar: payMethod });
      setOrders((prev) => prev.map((item) => (item.id === payModalOrder.id ? res.data : item)));
      setPayModalOrder(null);
    } catch (err) {
      setActionError(err.message || 'Gagal mengonfirmasi pembayaran.');
    } finally {
      setPaying(false);
    }
  }

  return (
    <div>
      <div className="mb-3">
        <div className="widi-breadcrumb">WIDI LAUNDRY / STATUS</div>
        <h1 className="widi-page-title">Status Cucian</h1>
        <div className="widi-subtitle">
          {counts['Semua aktif']} cucian aktif &middot; {counts['Siap diambil']} siap diambil
        </div>
      </div>

      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-stretch align-items-lg-center gap-3 mb-3">
        <div className="widi-filter-strip" role="tablist" aria-label="Filter status cucian">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              onClick={() => setActiveTab(tab)}
              className={`widi-filter-pill${activeTab === tab ? ' is-active' : ''}`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="position-relative" style={{ minWidth: '260px' }}>
          <Form.Label htmlFor="status-search" className="visually-hidden">
            Cari nomor nota atau nama pelanggan
          </Form.Label>
          <span
            className="position-absolute top-50 translate-middle-y ms-3"
            style={{ color: 'var(--text-muted)', pointerEvents: 'none' }}
          >
            <SearchIcon size={16} />
          </span>
          <Form.Control
            id="status-search"
            type="search"
            className="widi-input ps-5"
            placeholder="Cari no. nota atau pelanggan"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Summary stat tiles */}
      <Row className="g-2 g-md-3 mb-4">
        {[
          { label: 'Semua aktif', value: counts['Semua aktif'] },
          { label: 'Diterima', value: counts.Diterima },
          { label: 'Dicuci', value: counts.Dicuci },
          { label: 'Kering / Lipat', value: counts.Dikeringkan },
          { label: 'Siap diambil', value: counts['Siap diambil'] },
          { label: 'Perlu perhatian', value: counts['Perlu perhatian'] }
        ].map((stat) => (
          <Col xs={6} md={4} lg={2} key={stat.label}>
            <div className="widi-card py-2 px-3 d-flex justify-content-between align-items-center">
              <span className="small" style={{ color: 'var(--text-muted)' }}>
                {stat.label}
              </span>
              <span className="fw-bold fs-5" style={{ color: 'var(--ocean-primary)' }}>
                {stat.value}
              </span>
            </div>
          </Col>
        ))}
      </Row>

      {actionError && (
        <Alert variant="danger" dismissible onClose={() => setActionError('')}>
          {actionError}
        </Alert>
      )}

      {loading ? (
        <div className="widi-card widi-loading">
          <Spinner animation="border" role="status" />
          <p className="mt-3 mb-0" style={{ color: 'var(--text-muted)' }}>
            Memuat status cucian...
          </p>
        </div>
      ) : error ? (
        <Alert variant="danger" className="d-flex justify-content-between align-items-center">
          <span>{error}</span>
          <button type="button" className="btn-widi-outline" onClick={fetchOrders}>
            Coba Lagi
          </button>
        </Alert>
      ) : filteredOrders.length === 0 ? (
        <div
          className="widi-card text-center widi-fade-in d-flex flex-column align-items-center justify-content-center"
          style={{ width: '100%', minHeight: 'calc(100vh - 360px)' }}
        >
          <h2 className="h5 fw-bold mb-2">
            {activeTab === 'Sudah diambil' ? 'Belum ada cucian yang diambil hari ini' : 'Belum ada cucian di filter ini'}
          </h2>
          <p className="mb-3" style={{ color: 'var(--text-muted)', maxWidth: '540px' }}>
            {searchQuery
              ? `Tidak ditemukan nota untuk pencarian "${searchQuery}".`
              : activeTab === 'Sudah diambil'
                ? 'Daftar ini otomatis dimulai lagi setiap pukul 00:00. Arsip transaksi lama tetap tersimpan di halaman Invoice dan Laporan.'
                : 'Buat order baru di Kasir atau pilih tab status lain.'}
          </p>
          <div className="d-flex justify-content-center gap-2">
            {searchQuery && (
              <button type="button" className="btn-widi-outline" onClick={() => setSearchQuery('')}>
                Reset Pencarian
              </button>
            )}
            <Link to="/kasir" className="btn-widi-primary text-decoration-none">
              Buat Order di Kasir
            </Link>
          </div>
        </div>
      ) : (
        <Row className="g-3 widi-fade-in">
          {visibleOrders.map((order) => {
            const pipeline = order.status_pipeline || [];
            const currentIdx = pipeline.indexOf(order.status);
            const nextStatus = currentIdx >= 0 ? pipeline[currentIdx + 1] : null;
            const isOverdue =
              order.status !== 'Sudah diambil' &&
              order.estimated_ready_at &&
              order.estimated_ready_at < nowIso;

            const waPhone = normalizeWaPhone(order.customer_phone);
            const waUrl = waPhone
              ? `https://wa.me/${waPhone}?text=${encodeURIComponent(buildWhatsappMessage(order))}`
              : '';

            return (
              <Col md={6} xl={4} key={order.id}>
                <article className="widi-card h-100 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
                      <Link
                        to={`/invoice/${order.invoice_token}`}
                        className="small fw-semibold text-decoration-none"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {order.no_order}
                      </Link>
                      <span className={getStatusBadgeClass(order.status)}>{order.status}</span>
                    </div>

                    <h2 className="h5 fw-bold mb-1">{order.customer_name}</h2>
                    <div className="small mb-3" style={{ color: 'var(--text-muted)' }}>
                      {order.layanan} &middot; {order.berat_kg} kg ({order.jumlah_mesin} mesin / {order.jumlah_koin} koin)
                    </div>

                    <div
                      className="d-flex justify-content-between align-items-center py-2 border-top small"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <span className="d-inline-flex align-items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                        <CalendarIcon size={14} />
                        <span>
                          {order.status === 'Siap diambil'
                            ? `Siap sejak ${formatTimeIndo(order.ready_at || order.created_at)}`
                            : `Estimasi ${formatTimeIndo(order.estimated_ready_at)}`}
                        </span>
                      </span>
                      <span
                        className="fw-semibold"
                        style={{
                          color: order.payment_status === 'Lunas' ? 'var(--ocean-primary)' : 'var(--amber-text)'
                        }}
                      >
                        {order.payment_status}
                      </span>
                    </div>

                    <div className="d-flex flex-wrap gap-2 mb-3">
                      <span className="widi-badge widi-badge--neutral">
                        {order.tipe_layanan === 'self_service' ? 'Self service' : 'Jasa petugas'}
                      </span>
                      {isOverdue && <span className="widi-badge widi-badge--danger">Lewat estimasi</span>}
                      <button
                        type="button"
                        onClick={() => setHistoryModalOrder(order)}
                        className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                        style={{ color: 'var(--ocean-primary)' }}
                      >
                        Riwayat ({order.status_history?.length || 1})
                      </button>
                    </div>
                  </div>

                  <div className="d-flex flex-column gap-2">
                    {order.payment_status !== 'Lunas' && (
                      <button
                        type="button"
                        className="btn-widi-outline w-100"
                        onClick={() => setPayModalOrder(order)}
                      >
                        Konfirmasi Pembayaran ({formatRupiah(order.total)})
                      </button>
                    )}

                    {order.status === 'Siap diambil' && waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-widi-outline w-100 text-decoration-none"
                      >
                        <WhatsAppIcon size={17} />
                        <span>Kabar Siap Diambil via WA</span>
                      </a>
                    )}

                    {nextStatus ? (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => handleAdvanceStage(order)}
                        className="btn-widi-primary w-100"
                      >
                        {busyId === order.id ? 'Memperbarui...' : getNextStageLabel(nextStatus)}
                      </button>
                    ) : (
                      <Link to={`/invoice/${order.invoice_token}`} className="btn-widi-outline w-100 text-decoration-none">
                        Lihat Nota
                      </Link>
                    )}
                  </div>
                </article>
              </Col>
            );
          })}
        </Row>
      )}

      {activeTab === 'Sudah diambil' && !loading && !error && (
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3">
          <span className="small" style={{ color: 'var(--text-muted)' }}>
            Menampilkan {visibleOrders.length} dari {filteredOrders.length} transaksi yang diambil hari ini.
          </span>
          <div className="d-flex flex-wrap gap-2">
            {filteredOrders.length > archiveLimit && (
              <button
                type="button"
                className="btn-widi-outline"
                onClick={() => setArchiveLimit((limit) => limit + 12)}
              >
                Tampilkan lebih banyak
              </button>
            )}
            <Link to="/invoice" className="btn-widi-primary text-decoration-none">
              Cari riwayat lengkap di Invoice
            </Link>
          </div>
        </div>
      )}

      {/* Modal riwayat status (T03) */}
      <Modal show={Boolean(historyModalOrder)} onHide={() => setHistoryModalOrder(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="h6 fw-bold">
            Riwayat Status {historyModalOrder?.no_order}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {historyModalOrder && (
            <div className="d-flex flex-column gap-3">
              <div className="small" style={{ color: 'var(--text-muted)' }}>
                Pelanggan: <strong style={{ color: 'var(--text-primary)' }}>{historyModalOrder.customer_name}</strong> &middot;{' '}
                Mesin: #{(historyModalOrder.machine_numbers || [1]).join(', #')}
              </div>
              <ul className="list-unstyled mb-0 d-flex flex-column gap-2">
                {(historyModalOrder.status_history || []).map((entry, idx) => (
                  <li key={`${entry.status}-${idx}`} className="widi-subtle-box py-2 px-3">
                    <div className="d-flex justify-content-between align-items-center">
                      <span className="fw-bold small">{entry.status}</span>
                      <span className="small" style={{ color: 'var(--text-muted)' }}>
                        {new Date(entry.timestamp).toLocaleString('id-ID')}
                      </span>
                    </div>
                    {entry.note && (
                      <div className="small mt-1" style={{ color: 'var(--text-muted)' }}>
                        {entry.note}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Modal.Body>
      </Modal>

      {/* Modal konfirmasi bayar (T04) */}
      <Modal show={Boolean(payModalOrder)} onHide={() => setPayModalOrder(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="h6 fw-bold">
            Konfirmasi Pembayaran {payModalOrder?.no_order}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="mb-3">
            Total tagihan: <strong>{formatRupiah(payModalOrder?.total)}</strong>
          </div>
          <div className="d-flex gap-2">
            {['Tunai', 'QRIS'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPayMethod(m)}
                className={`btn-widi-choice${payMethod === m ? ' is-selected' : ''}`}
              >
                {m}
              </button>
            ))}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn-widi-outline" onClick={() => setPayModalOrder(null)}>
            Batal
          </button>
          <button type="button" disabled={paying} className="btn-widi-primary" onClick={handleConfirmPayment}>
            {paying ? 'Menyimpan...' : `Konfirmasi Lunas (${payMethod})`}
          </button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
