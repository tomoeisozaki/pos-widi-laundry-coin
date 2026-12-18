import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Alert, Col, Container, Form, Row, Spinner } from 'react-bootstrap';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../api/client';
import FormalInvoiceCard from '../components/FormalInvoiceCard';
import { PrinterIcon, WhatsAppIcon } from '../components/Icons';
import { filterInvoices } from '../utils/invoiceSearch';
import {
  addonQuantity,
  buildWhatsappInvoiceMessage,
  formatDateIndo,
  formatRupiah,
  formatTimeIndo,
  normalizeWaPhone,
  publicInvoiceUrl
} from '../utils/format';

const PRINT_BODY_CLASSES = ['print-receipt', 'print-invoice'];
const THERMAL_PAGE_STYLE_ID = 'widi-thermal-page-style';

function clearPrintMode() {
  document.body.classList.remove(...PRINT_BODY_CLASSES);
  document.getElementById(THERMAL_PAGE_STYLE_ID)?.remove();
}

function measureReceiptHeightMm() {
  const el = document.querySelector('.print-only-receipt');
  if (!el) return 140;
  const prev = el.getAttribute('style') || '';
  el.style.display = 'block';
  el.style.visibility = 'hidden';
  el.style.position = 'absolute';
  el.style.width = '58mm';
  el.style.padding = '2mm 4mm';
  el.style.boxSizing = 'border-box';
  const heightPx = el.getBoundingClientRect().height;
  if (prev) el.setAttribute('style', prev);
  else el.removeAttribute('style');
  return heightPx > 0 ? Math.ceil((heightPx * 25.4) / 96) + 8 : 140;
}

function printDocument(mode) {
  clearPrintMode();
  const isReceipt = mode !== 'invoice';
  document.body.classList.add(isReceipt ? 'print-receipt' : 'print-invoice');
  if (isReceipt) {
    const heightMm = measureReceiptHeightMm();
    const style = document.createElement('style');
    style.id = THERMAL_PAGE_STYLE_ID;
    style.textContent = `@page { size: 58mm ${heightMm}mm; margin: 0; }`;
    document.head.appendChild(style);
  }
  const cleanup = () => {
    clearPrintMode();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  // Fallback cleanup for browsers where afterprint is skipped on cancel.
  setTimeout(cleanup, 500);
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

  const [invoice, setInvoice] = useState(location.state?.order || null);
  const [store, setStore] = useState(null);
  const [review, setReview] = useState(null);
  const [reviewText, setReviewText] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const qrCanvas = useRef(null);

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
          setReview(pubRes.data.review || null);

          if (!isPublicView) {
            const ordList = await api.getOrders();
            if (!active) return;
            const fullMatch = (ordList.data || []).find((o) => o.invoice_token === token);
            if (fullMatch) {
              setInvoice({
                ...fullMatch,
                flowchart_steps: pubRes.data.invoice.flowchart_steps
              });
            }
          }
        } else if (!isPublicView) {
          // Tanpa token: halaman Invoice menampilkan riwayat semua nota.
          const ordRes = await api.getOrders();
          if (!active) return;
          setOrders(ordRes.data || []);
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

  const visibleOrders = useMemo(() => filterInvoices(orders, search), [orders, search]);
  const showList = !token && !isPublicView;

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

  async function handleReviewSubmit(event) {
    event.preventDefault();
    const clean = reviewText.trim();
    if (clean.length < 3) {
      setReviewError('Ulasan minimal 3 karakter.');
      return;
    }
    setReviewSaving(true);
    setReviewError('');
    setReviewNotice('');
    try {
      const res = await api.submitInvoiceReview(token, clean);
      setReview(res.data);
      setReviewText('');
      setReviewNotice('Terima kasih! Ulasan Anda sudah tersimpan.');
    } catch (err) {
      setReviewError(err.message || 'Gagal mengirim ulasan.');
    } finally {
      setReviewSaving(false);
    }
  }

  const content = (() => {
    if (loading) {
      return (
        <div className="widi-card widi-loading">
          <Spinner animation="border" role="status" />
          <p className="mt-3 mb-0" style={{ color: 'var(--text-muted)' }}>
            Memuat data invoice...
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

    if (showList) {
      return (
        <div className="widi-fade-in">
          <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
            <div>
              <div className="widi-breadcrumb">WIDI LAUNDRY / INVOICE</div>
              <h1 className="widi-page-title">Riwayat Invoice</h1>
              <div className="widi-subtitle">
                Cari nota pelanggan untuk mencetak ulang atau mengirim ke WhatsApp.
              </div>
            </div>
            <Form.Control
              type="search"
              className="widi-input"
              style={{ maxWidth: '320px' }}
              placeholder="Cari no. nota, nama, atau no. HP..."
              aria-label="Cari invoice"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <section className="widi-card" aria-labelledby="invoice-list-title">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h2 id="invoice-list-title" className="h6 fw-bold mb-0">
                Daftar invoice
              </h2>
              <span className="widi-badge widi-badge--ocean">{visibleOrders.length} nota</span>
            </div>

            {orders.length === 0 ? (
              <div className="text-center py-5">
                <h2 className="h5 fw-bold mb-2">Belum ada transaksi</h2>
                <p className="mb-3" style={{ color: 'var(--text-muted)' }}>
                  Buat order baru di halaman Kasir untuk mencetak nota dan QR lacak.
                </p>
                <Link to="/kasir" className="btn-widi-primary text-decoration-none">
                  Buat Order di Kasir
                </Link>
              </div>
            ) : visibleOrders.length === 0 ? (
              <div className="text-center py-5">
                <p className="mb-3" style={{ color: 'var(--text-muted)' }}>
                  Tidak ada invoice yang cocok dengan “{search.trim()}”.
                </p>
                <button type="button" className="btn-widi-outline" onClick={() => setSearch('')}>
                  Hapus Pencarian
                </button>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr className="small" style={{ color: 'var(--text-muted)' }}>
                      <th>No. Invoice</th>
                      <th>Tanggal</th>
                      <th>Pelanggan</th>
                      <th className="text-end">Total</th>
                      <th>Status</th>
                      <th className="text-end">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleOrders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="small fw-semibold">{ord.no_order}</td>
                        <td className="small">{formatDateIndo(ord.created_at)}</td>
                        <td className="small">
                          {ord.customer_name}
                          {ord.customer_phone ? (
                            <div style={{ color: 'var(--text-muted)' }}>{ord.customer_phone}</div>
                          ) : null}
                        </td>
                        <td className="small fw-semibold text-end">{formatRupiah(ord.total)}</td>
                        <td>
                          <span className={getPaymentBadgeClass(ord.payment_status)}>
                            {ord.payment_status}
                          </span>{' '}
                          <span className={getLaundryBadgeClass(ord.status)}>{ord.status}</span>
                        </td>
                        <td className="text-end">
                          <Link
                            to={`/invoice/${ord.invoice_token}`}
                            className="btn-widi-outline py-1 px-2 small text-decoration-none"
                          >
                            Lihat Nota
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      );
    }

    if (!invoice) {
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

    const waPhone = !isPublicView ? normalizeWaPhone(invoice.customer_phone) : '';
    const waMessage = buildWhatsappInvoiceMessage(invoice, store);
    const waHref = waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waMessage)}` : '';
    const qrUrl = publicInvoiceUrl(invoice);
    const sabunQty = addonQuantity(invoice, 'sabun');
    const pelembutQty = addonQuantity(invoice, 'pelembut');
    const kasirName = invoice.kasir_name || staff?.name || 'Kasir';
    const kasirCode = invoice.staff_code || (invoice.kasir_name ? '' : staff?.code) || '';

    return (
      <div className="widi-fade-in">
        {!isPublicView && (
          <Link
            to="/invoice"
            className="btn-widi-outline text-decoration-none d-inline-flex align-items-center gap-2 mb-3 no-print"
          >
            <span aria-hidden="true">←</span>
            <span>Kembali ke Daftar Invoice</span>
          </Link>
        )}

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
          </div>

          <Row className="g-4 align-items-stretch">
            <Col lg={isPublicView ? 12 : 8} className="widi-invoice-formal-col">
              <FormalInvoiceCard invoice={invoice} store={store} staff={staff} className="h-100" />
            </Col>

            {isPublicView && (
              <Col lg={12} className="no-print">
                <section className="widi-card" aria-labelledby="public-review-title">
                  <h2 id="public-review-title" className="h6 fw-bold mb-1">Ulasan Pelanggan</h2>
                  <p className="small mb-3" style={{ color: 'var(--text-muted)' }}>
                    Bagaimana layanan kami pada nota {invoice.no_order}? Masukan Anda membantu kami meningkatkan kualitas layanan.
                  </p>
                  {reviewNotice && <Alert variant="success" className="py-2 small">{reviewNotice}</Alert>}
                  {reviewError && <Alert variant="warning" className="py-2 small">{reviewError}</Alert>}

                  {review ? (
                    <div className="widi-subtle-box">
                      <div className="d-flex flex-wrap justify-content-between gap-2 mb-1">
                        <span className="small fw-semibold">{review.customer_name}</span>
                        <span className="small" style={{ color: 'var(--text-muted)' }}>
                          {formatDateIndo(review.created_at)}
                        </span>
                      </div>
                      <p className="mb-0 small">{review.review_text}</p>
                      {review.owner_reply ? (
                        <div className="mt-3 pt-2 border-top" style={{ borderColor: 'var(--border-subtle)' }}>
                          <div className="small fw-semibold" style={{ color: 'var(--ocean-700, #0d6efd)' }}>
                            Balasan {store?.shortName || 'Widi Laundry Coin'}
                          </div>
                          <p className="mb-0 small mt-1">{review.owner_reply}</p>
                        </div>
                      ) : (
                        <div className="small mt-2" style={{ color: 'var(--text-muted)' }}>
                          Terima kasih, ulasan Anda sudah diterima toko.
                        </div>
                      )}
                    </div>
                  ) : (
                    <Form onSubmit={handleReviewSubmit}>
                      <Form.Group controlId="public-invoice-review" className="mb-2">
                        <Form.Control
                          as="textarea"
                          rows={3}
                          maxLength={500}
                          required
                          value={reviewText}
                          disabled={reviewSaving}
                          placeholder="Tulis pengalaman Anda (mis. cucian bersih, wangi, pelayanan ramah)..."
                          onChange={(e) => { setReviewText(e.target.value); setReviewError(''); }}
                        />
                      </Form.Group>
                      <button
                        type="submit"
                        className="btn-widi-primary"
                        disabled={reviewSaving || reviewText.trim().length < 3}
                      >
                        {reviewSaving ? 'Mengirim...' : 'Kirim Ulasan'}
                      </button>
                    </Form>
                  )}
                </section>
              </Col>
            )}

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

                    {qrUrl && (
                      <>
                        <QRCodeCanvas ref={qrCanvas} value={qrUrl} size={256} marginSize={4} level="M" hidden />
                        <button
                          type="button"
                          className="btn-widi-outline w-100"
                          onClick={() => {
                            if (!qrCanvas.current) return;
                            const download = document.createElement('a');
                            download.href = qrCanvas.current.toDataURL('image/png');
                            download.download = `QR-${invoice.no_order}.png`;
                            download.click();
                          }}
                        >
                          Unduh QR Lacak (PNG)
                        </button>
                      </>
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
                    {sabunQty > 0 && (
                      <div className="d-flex justify-content-between">
                        <span>Sabun ({sabunQty} sachet)</span>
                        <span>{formatRupiah(invoice.biaya_sabun)}</span>
                      </div>
                    )}
                    {pelembutQty > 0 && (
                      <div className="d-flex justify-content-between">
                        <span>Pelembut ({pelembutQty} sachet)</span>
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

                {review && (
                  <section className="widi-card">
                    <h2 className="h6 fw-bold mb-2">Ulasan pelanggan</h2>
                    <p className="small mb-2">{review.review_text}</p>
                    <div className="small" style={{ color: 'var(--text-muted)' }}>
                      {review.owner_reply ? `Dibalas Owner: "${review.owner_reply}"` : 'Belum dibalas Owner.'}
                    </div>
                  </section>
                )}
              </Col>
            )}
          </Row>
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
          {sabunQty > 0 && (
            <div className="d-flex justify-content-between">
              <span>Sabun ({sabunQty} sachet)</span>
              <span>{formatRupiah(invoice.biaya_sabun)}</span>
            </div>
          )}
          {pelembutQty > 0 && (
            <div className="d-flex justify-content-between">
              <span>Pelembut ({pelembutQty} sachet)</span>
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
