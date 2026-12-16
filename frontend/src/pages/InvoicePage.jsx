import { useEffect, useMemo, useState } from 'react';
import { Alert, Col, Container, Row, Spinner } from 'react-bootstrap';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import FormalInvoiceCard from '../components/FormalInvoiceCard';
import { PrinterIcon, WhatsAppIcon } from '../components/Icons';
import {
  buildWhatsappMessage,
  formatDateIndo,
  formatRupiah,
  formatTimeIndo,
  normalizeWaPhone
} from '../utils/format';

const PRINT_BODY_CLASSES = ['print-receipt', 'print-invoice'];

function clearPrintMode() {
  document.body.classList.remove(...PRINT_BODY_CLASSES);
}

function printDocument(mode) {
  clearPrintMode();
  document.body.classList.add(mode === 'invoice' ? 'print-invoice' : 'print-receipt');
  const cleanup = () => {
    clearPrintMode();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
}

const LATEST_LIMIT = 8;

function localDateKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function getPaymentBadgeClass(status) {
  return status === 'Lunas' ? 'widi-badge widi-badge--ocean' : 'widi-badge widi-badge--amber';
}

function getLaundryBadgeClass(status) {
  if (status === 'Siap diambil' || status === 'Sudah diambil') return 'widi-badge widi-badge--ocean';
  if (status === 'Dicuci' || status === 'Dikeringkan') return 'widi-badge widi-badge--info';
  if (status === 'Dilipat') return 'widi-badge widi-badge--amber';
  return 'widi-badge widi-badge--neutral';
}

export default function InvoicePage({ isPublicView = false, staff = null }) {
  const { token } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [invoice, setInvoice] = useState(location.state?.order || null);
  const [store, setStore] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [todayKey, setTodayKey] = useState(() => localDateKey(new Date()));

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        if (token) {
          const pubRes = await api.getPublicInvoice(token);
          if (!active) return;
          const internalPhone = !isPublicView ? location.state?.order?.customer_phone : null;
          setInvoice({
            ...pubRes.data.invoice,
            customer_phone: internalPhone || null
          });
          setStore(pubRes.data.store);

          if (!isPublicView) {
            const ordList = await api.getOrders();
            if (!active) return;
            setRecentOrders(ordList.data || []);
            const fullMatch = (ordList.data || []).find((o) => o.invoice_token === token);
            if (fullMatch) {
              setInvoice({
                ...fullMatch,
                flowchart_steps: pubRes.data.invoice.flowchart_steps
              });
            }
          }
        } else {
          const [ordRes, svcRes] = await Promise.all([api.getOrders(), api.getServices()]);
          if (!active) return;
          const list = ordRes.data || [];
          setRecentOrders(list);
          setStore(svcRes.data.store);
          setInvoice(list.find((o) => localDateKey(o.created_at) === localDateKey(new Date())) || null);
        }
      } catch (err) {
        if (active) setError(err.message || 'Invoice tidak ditemukan.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [token, isPublicView, location.state]);

  useEffect(() => {
    if (location.state?.autoPrint && invoice && !loading) {
      const timer = setTimeout(() => printDocument('receipt'), 250);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [location.state, invoice, loading]);

  useEffect(() => clearPrintMode, []);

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

  // Halaman kasir /invoice hanya menampilkan nota hari ini; tautan bertoken tetap utuh.
  useEffect(() => {
    if (isPublicView || token) return;
    setInvoice((prev) => (prev && localDateKey(prev.created_at) === todayKey ? prev : null));
  }, [todayKey, isPublicView, token]);

  const sortedOrders = useMemo(
    () => [...recentOrders].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
    [recentOrders]
  );

  const dayOrders = useMemo(() => {
    if (isPublicView) return sortedOrders;
    const today = sortedOrders.filter((o) => localDateKey(o.created_at) === todayKey);
    if (invoice && !today.some((o) => o.id === invoice.id)) return [invoice, ...today];
    return today;
  }, [sortedOrders, todayKey, isPublicView, invoice]);

  const latestOrders = useMemo(
    () => dayOrders.slice(0, LATEST_LIMIT),
    [dayOrders]
  );

  function handleOpenOrder(order) {
    setInvoice(order);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleConfirmPayment(method) {
    if (!invoice) return;
    setPaying(true);
    try {
      const res = await api.confirmPayment(invoice.id, { metode_bayar: method });
      setInvoice(res.data);
    } catch (err) {
      setError(err.message || 'Gagal konfirmasi pembayaran.');
    } finally {
      setPaying(false);
    }
  }

  const content = (() => {
    if (loading) {
      return (
        <div className="widi-card widi-loading">
          <Spinner animation="border" role="status" />
          <p className="mt-3 mb-0" style={{ color: 'var(--text-muted)' }}>
            Memuat nota transaksi...
          </p>
        </div>
      );
    }

    if (error) {
      return (
        <Alert variant="danger" className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span>{error}</span>
          {!isPublicView && (
            <Link to="/kasir" className="btn-widi-outline text-decoration-none">
              Kembali ke Kasir
            </Link>
          )}
        </Alert>
      );
    }

    if (!invoice) {
      if (isPublicView || token) {
        return (
          <div className="widi-card text-center py-5">
            <h2 className="h5 fw-bold mb-2">Belum ada nota tersimpan</h2>
            <p className="mb-3" style={{ color: 'var(--text-muted)' }}>
              Buat order baru di halaman Kasir untuk mencetak nota dan QR lacak.
            </p>
            <Link to="/kasir" className="btn-widi-primary text-decoration-none">
              Buat Order Baru
            </Link>
          </div>
        );
      }

      return (
        <div className="widi-fade-in">
          <div className="no-print d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
            <div>
              <div className="widi-breadcrumb">WIDI LAUNDRY / INVOICE</div>
              <h1 className="widi-page-title">Nota tersimpan</h1>
              <div className="widi-subtitle">Cetak struk atau kirim ke pelanggan lewat WhatsApp.</div>
            </div>
            <div>
              <label htmlFor="invoice-switcher" className="small fw-semibold d-block mb-1">
                Pilih nota lain
              </label>
              <select id="invoice-switcher" className="form-select widi-input" disabled>
                <option>Belum ada nota hari ini</option>
              </select>
            </div>
          </div>

          <div
            className="widi-card d-flex flex-column align-items-center justify-content-center text-center"
            style={{ width: '100%', minHeight: 'calc(100vh - 260px)' }}
          >
            <h2 className="h5 fw-bold mb-2">Belum ada nota transaksi hari ini</h2>
            <p className="mb-3" style={{ color: 'var(--text-muted)' }}>
              Buat transaksi baru di halaman Kasir untuk mencetak atau mengirim nota.
            </p>
            <Link to="/kasir" className="btn-widi-primary text-decoration-none">
              Buat Order di Kasir
            </Link>
          </div>
        </div>
      );
    }

    const waPhone = !isPublicView ? normalizeWaPhone(invoice.customer_phone) : '';
    const waMessage = buildWhatsappMessage(invoice, store?.shortName || 'Widi Laundry Coin');
    const waHref = waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waMessage)}` : '';
    const kasirName = invoice.kasir_name || staff?.name || 'Kasir';
    const kasirCode = invoice.staff_code || (invoice.kasir_name ? '' : staff?.code) || '';

    return (
      <div className="widi-fade-in">
        <div className="widi-invoice-screen">
          <div className="no-print d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
            <div>
              <div className="widi-breadcrumb">WIDI LAUNDRY / INVOICE</div>
              <h1 className="widi-page-title">
                {isPublicView ? 'Nota Transaksi & Status Cucian' : 'Nota tersimpan'}
              </h1>
              <div className="widi-subtitle">
                {isPublicView
                  ? 'Rincian transaksi resmi dan pemantauan status cucian Anda di Widi Laundry Coin.'
                  : 'Cetak struk atau kirim ke pelanggan lewat WhatsApp.'}
              </div>
            </div>

            {!isPublicView && dayOrders.length > 1 && (
              <div>
                <label htmlFor="invoice-switcher" className="small fw-semibold d-block mb-1">
                  Pilih nota lain
                </label>
                <select
                  id="invoice-switcher"
                  className="form-select widi-input"
                  value={invoice.invoice_token}
                  onChange={(e) => navigate(`/invoice/${e.target.value}`)}
                >
                  {dayOrders.map((ord) => (
                    <option key={ord.id} value={ord.invoice_token}>
                      {ord.no_order} - {ord.customer_name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <Row className="g-4 align-items-stretch">
            <Col lg={isPublicView ? 12 : 8} className="widi-invoice-formal-col">
              <FormalInvoiceCard invoice={invoice} store={store} staff={staff} className="h-100" />
            </Col>

            {!isPublicView && (
              <Col lg={4} className="no-print d-flex flex-column gap-3">
                <section className="widi-card">
                  <h2 className="h6 fw-bold mb-3">Bagikan nota</h2>
                  <div className="d-flex flex-column gap-2">
                    {waHref ? (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-widi-primary w-100 text-decoration-none"
                      >
                        <WhatsAppIcon size={18} />
                        <span>Kirim ke WhatsApp</span>
                      </a>
                    ) : (
                      <button type="button" disabled className="btn-widi-primary w-100">
                        <WhatsAppIcon size={18} />
                        <span>No. WA tidak disimpan (tanpa persetujuan)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => printDocument('receipt')}
                      className="btn-widi-outline w-100"
                    >
                      <PrinterIcon size={18} />
                      <span>Cetak struk 58 mm</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => printDocument('invoice')}
                      className="btn-widi-outline w-100"
                    >
                      Unduh PDF / Simpan Cetak
                    </button>

                    {invoice.payment_status !== 'Lunas' && (
                      <div className="pt-2 border-top mt-1" style={{ borderColor: 'var(--border-subtle)' }}>
                        <div className="small fw-semibold mb-2">Lunasi tagihan sekarang:</div>
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            disabled={paying}
                            onClick={() => handleConfirmPayment('Tunai')}
                            className="btn-widi-choice"
                          >
                            Tunai
                          </button>
                          <button
                            type="button"
                            disabled={paying}
                            onClick={() => handleConfirmPayment('QRIS')}
                            className="btn-widi-choice is-selected"
                          >
                            QRIS
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </section>

                <section className="widi-card">
                  <h2 className="h6 fw-bold mb-2">Pratinjau pesan WhatsApp</h2>
                  <pre
                    className="mb-0 p-3 rounded-3 small"
                    style={{
                      backgroundColor: 'var(--ocean-tint)',
                      color: 'var(--text-primary)',
                      whiteSpace: 'pre-wrap',
                      fontFamily: 'inherit'
                    }}
                  >
                    {waMessage}
                  </pre>
                </section>

                <section className="widi-card">
                  <h2 className="h6 fw-bold mb-3">Pratinjau struk 58 mm</h2>
                  <div className="widi-receipt-58">
                    <div className="text-center fw-bold">{(store?.shortName || 'WIDI LAUNDRY').toUpperCase()}</div>
                    <div className="text-center" style={{ fontSize: '11px' }}>
                      {store?.address || 'Jl. Gatot Subroto, Denpasar'}
                    </div>
                    <div className="widi-receipt-divider" />
                    <div>{invoice.no_order}</div>
                    <div>
                      {formatDateIndo(invoice.created_at)} {formatTimeIndo(invoice.created_at)}
                    </div>
                    <div>
                      Kasir: {kasirName}
                      {kasirCode ? ` (${kasirCode})` : ''}
                    </div>
                    <div>{invoice.customer_name}</div>
                    <div className="widi-receipt-divider" />
                    <div className="d-flex justify-content-between">
                      <span>{invoice.layanan}</span>
                      <span>{formatRupiah(invoice.biaya_layanan)}</span>
                    </div>
                    <div>
                      {invoice.berat_kg}kg / {invoice.jumlah_mesin} mesin / {invoice.jumlah_koin} koin
                    </div>
                    <div>Menuju mesin #{(invoice.machine_numbers || [1]).join(', #')}</div>
                    {invoice.sabun && (
                      <div className="d-flex justify-content-between">
                        <span>Sabun</span>
                        <span>{formatRupiah(invoice.biaya_sabun)}</span>
                      </div>
                    )}
                    {invoice.pelembut && (
                      <div className="d-flex justify-content-between">
                        <span>Pelembut</span>
                        <span>{formatRupiah(invoice.biaya_pelembut)}</span>
                      </div>
                    )}
                    <div className="widi-receipt-divider" />
                    <div className="d-flex justify-content-between fw-bold">
                      <span>TOTAL ({invoice.payment_status})</span>
                      <span>{formatRupiah(invoice.total)}</span>
                    </div>
                    <div className="text-center mt-2" style={{ fontSize: '11px' }}>
                      Estimasi selesai: {formatTimeIndo(invoice.estimated_ready_at)} WITA
                    </div>
                  </div>
                </section>
              </Col>
            )}
          </Row>

          {!isPublicView && (
            <section className="widi-card no-print mt-4" aria-labelledby="invoice-latest-title">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                  <h2 id="invoice-latest-title" className="h6 fw-bold mb-1">
                    Transaksi terbaru
                  </h2>
                  <div className="small" style={{ color: 'var(--text-muted)' }}>
                    Nota transaksi hari ini. Pilih Lihat Nota untuk mencetak atau mengirim ulang.
                  </div>
                </div>
                <span className="widi-badge widi-badge--ocean">{latestOrders.length} nota</span>
              </div>

              {latestOrders.length === 0 ? (
                <div className="text-center py-4 small" style={{ color: 'var(--text-muted)' }}>
                  Belum ada transaksi hari ini.
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead>
                      <tr className="small" style={{ color: 'var(--text-muted)' }}>
                        <th>No. Nota</th>
                        <th>Tanggal</th>
                        <th>Pelanggan</th>
                        <th className="text-end">Total</th>
                        <th>Status Bayar</th>
                        <th>Status Cucian</th>
                        <th className="text-end">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {latestOrders.map((trx) => (
                        <tr key={trx.id}>
                          <td className="small fw-semibold">{trx.no_order}</td>
                          <td className="small">{formatDateIndo(trx.created_at)}</td>
                          <td className="small">{trx.customer_name}</td>
                          <td className="small fw-semibold text-end">{formatRupiah(trx.total)}</td>
                          <td>
                            <span className={getPaymentBadgeClass(trx.payment_status)}>
                              {trx.payment_status}
                            </span>
                          </td>
                          <td>
                            <span className={getLaundryBadgeClass(trx.status)}>{trx.status}</span>
                          </td>
                          <td className="text-end">
                            <button
                              type="button"
                              onClick={() => handleOpenOrder(trx)}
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
            </section>
          )}
        </div>

        <div className="print-only-receipt widi-receipt-58">
          <div className="text-center fw-bold">{(store?.shortName || 'WIDI LAUNDRY').toUpperCase()}</div>
          <div className="text-center">{store?.address || 'Jl. Gatot Subroto, Denpasar'}</div>
          <div className="widi-receipt-divider" />
          <div>{invoice.no_order}</div>
          <div>
            {formatDateIndo(invoice.created_at)} {formatTimeIndo(invoice.created_at)}
          </div>
          <div>
            Kasir: {kasirName}
            {kasirCode ? ` (${kasirCode})` : ''}
          </div>
          <div>Pelanggan: {invoice.customer_name}</div>
          <div className="widi-receipt-divider" />
          <div>
            {invoice.layanan} ({invoice.berat_kg} kg)
          </div>
          <div>
            {invoice.jumlah_mesin} mesin ({invoice.jumlah_koin} koin)
          </div>
          <div>Menuju mesin #{(invoice.machine_numbers || [1]).join(', #')}</div>
          <div className="d-flex justify-content-between">
            <span>Layanan</span>
            <span>{formatRupiah(invoice.biaya_layanan)}</span>
          </div>
          {invoice.sabun && (
            <div className="d-flex justify-content-between">
              <span>Sabun</span>
              <span>{formatRupiah(invoice.biaya_sabun)}</span>
            </div>
          )}
          {invoice.pelembut && (
            <div className="d-flex justify-content-between">
              <span>Pelembut</span>
              <span>{formatRupiah(invoice.biaya_pelembut)}</span>
            </div>
          )}
          <div className="widi-receipt-divider" />
          <div className="d-flex justify-content-between fw-bold">
            <span>TOTAL</span>
            <span>{formatRupiah(invoice.total)}</span>
          </div>
          <div>
            Bayar: {invoice.metode_bayar} ({invoice.payment_status})
          </div>
          <div className="widi-receipt-divider" />
          <div className="text-center">Terima kasih telah mencuci di Widi Laundry Coin</div>
        </div>
      </div>
    );
  })();

  if (isPublicView) {
    return (
      <div className="min-vh-100 py-4" style={{ backgroundColor: 'var(--bg-page)' }}>
        <Container fluid="lg">{content}</Container>
      </div>
    );
  }

  return content;
}
