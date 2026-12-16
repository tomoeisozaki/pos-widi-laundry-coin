import { QRCodeSVG } from 'qrcode.react';
import { BrandShirtIcon } from './Icons';
import OrderBarcode from './OrderBarcode';
import { formatDateIndo, formatRupiah, formatTimeIndo } from '../utils/format';

export default function FormalInvoiceCard({ invoice, store = null, staff = null, className = '' }) {
  if (!invoice) return null;

  const token = invoice.invoice_token || invoice.public_token || invoice.token || '';
  const publicUrl = `${window.location.origin}/invoice/${token}`;
  const kasirName = invoice.kasir_name || staff?.name || 'Kasir';
  const kasirCode = invoice.staff_code || (invoice.kasir_name ? '' : staff?.code) || '';
  const kasirDisplay = `${kasirName}${kasirCode ? ` (${kasirCode})` : ''}`;
  const layananMode = invoice.tipe_layanan === 'self_service' ? 'Self Service' : 'Dikerjakan Petugas';
  const notaItems = [
    {
      key: 'layanan',
      no: 1,
      title: invoice.layanan,
      mode: layananMode,
      qty: `${invoice.berat_kg} kg (${invoice.jumlah_mesin} mesin)`,
      unit: `${formatRupiah(invoice.harga_per_mesin)} / mesin`,
      subtotal: formatRupiah(invoice.biaya_layanan)
    }
  ];
  if (invoice.sabun) {
    notaItems.push({
      key: 'sabun',
      no: notaItems.length + 1,
      title: 'Sabun cuci',
      mode: 'Tambahan',
      qty: `${invoice.jumlah_mesin} mesin`,
      unit: `${formatRupiah(invoice.biaya_sabun / invoice.jumlah_mesin)} / mesin`,
      subtotal: formatRupiah(invoice.biaya_sabun)
    });
  }
  if (invoice.pelembut) {
    notaItems.push({
      key: 'pelembut',
      no: notaItems.length + 1,
      title: 'Pelembut pakaian',
      mode: 'Tambahan',
      qty: `${invoice.jumlah_mesin} mesin`,
      unit: `${formatRupiah(invoice.biaya_pelembut / invoice.jumlah_mesin)} / mesin`,
      subtotal: formatRupiah(invoice.biaya_pelembut)
    });
  }
  const emptyNotaRows = Math.max(0, 5 - notaItems.length);
  const paymentOptions = ['Tunai', 'QRIS', 'Transfer'];
  const activeMethod = String(invoice.metode_bayar || '').trim().toLowerCase();

  return (
    <section className={`widi-card widi-invoice-formal d-flex flex-column ${className}`.trim()}>
      <div className="widi-nota-sheet">
        <div className="widi-nota-header">
          <div className="widi-nota-logo" aria-hidden="true">
            <BrandShirtIcon size={28} />
          </div>
          <div className="widi-nota-store">
            <div className="widi-nota-store-name">WIDI LAUNDRY COIN GATSU</div>
            <div className="widi-nota-store-line">
              {store?.address || 'Jl. Gatot Subroto, Denpasar'}
            </div>
            <div className="widi-nota-store-line">
              WA Toko: {store?.whatsapp || '0812-0000-0000'}
            </div>
          </div>
          <div className="widi-nota-headright">
            <div className="widi-nota-title">NOTA TRANSAKSI</div>
            <div className="widi-nota-meta">
              <div className="widi-nota-meta-row">
                <span>No. Nota</span>
                <strong>{invoice.no_order}</strong>
              </div>
              <div className="widi-nota-meta-row">
                <span>Tanggal Masuk</span>
                <strong>{formatDateIndo(invoice.created_at)}</strong>
              </div>
              <div className="widi-nota-meta-row">
                <span>Estimasi Selesai</span>
                <strong>{formatTimeIndo(invoice.estimated_ready_at)} WITA</strong>
              </div>
            </div>
          </div>
        </div>

        <div className="widi-nota-customer">
          <div>
            <span className="widi-nota-label">Nama Pelanggan</span>
            <div className="widi-nota-value">{invoice.customer_name}</div>
          </div>
          <div>
            <span className="widi-nota-label">Keterangan</span>
            <div className="widi-nota-value">{invoice.customer_segment || '-'}</div>
          </div>
          <div>
            <span className="widi-nota-label">Kasir Bertugas</span>
            <div className="widi-nota-value">{kasirDisplay}</div>
          </div>
        </div>

        <table className="widi-nota-table">
          <colgroup>
            <col style={{ width: '7%' }} />
            <col style={{ width: '35%' }} />
            <col style={{ width: '17%' }} />
            <col style={{ width: '20%' }} />
            <col style={{ width: '21%' }} />
          </colgroup>
          <thead>
            <tr>
              <th>No.</th>
              <th>Layanan &amp; Mode</th>
              <th>Jumlah</th>
              <th>Harga Satuan</th>
              <th className="text-end">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {notaItems.map((item) => (
              <tr key={item.key}>
                <td className="text-center">{item.no}</td>
                <td>
                  <strong>{item.title}</strong>
                  <span className="widi-nota-cell-sub">{item.mode}</span>
                </td>
                <td>{item.qty}</td>
                <td>{item.unit}</td>
                <td className="text-end fw-semibold">{item.subtotal}</td>
              </tr>
            ))}
            {Array.from({ length: emptyNotaRows }).map((_, i) => (
              <tr key={`empty-nota-${i}`} className="widi-nota-empty-row">
                <td>&nbsp;</td>
                <td>&nbsp;</td>
                <td>&nbsp;</td>
                <td>&nbsp;</td>
                <td>&nbsp;</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="widi-nota-bottom">
          <div className="widi-nota-paytrack">
            <div className="widi-nota-box">
              <div className="widi-nota-box-title">Metode Pembayaran</div>
              <div className="widi-nota-pay-list">
                {paymentOptions.map((method) => {
                  const checked = activeMethod === method.toLowerCase();
                  return (
                    <div
                      key={method}
                      className="widi-nota-pay-item"
                      aria-label={`${method}${checked ? ' (dipilih)' : ''}`}
                    >
                      <span className="widi-nota-check" aria-hidden="true">
                        {checked ? '✓' : ''}
                      </span>
                      <span>{method}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="widi-nota-box widi-nota-track">
              <div className="widi-nota-box-title">Lacak Nota</div>
              <div className="widi-nota-track-body">
                <div className="widi-nota-qr">
                  <QRCodeSVG
                    value={publicUrl}
                    size={58}
                    bgColor="#ffffff"
                    fgColor="#000000"
                    level="M"
                  />
                </div>
                <div className="widi-nota-barcode">
                  <OrderBarcode value={invoice.no_order} compact />
                  <div className="widi-nota-track-note">Pindai QR untuk lacak nota</div>
                </div>
              </div>
            </div>
          </div>

          <div className="widi-nota-summary">
            <div className="widi-nota-summary-row">
              <span>Subtotal</span>
              <span>{formatRupiah(invoice.total)}</span>
            </div>
            <div className="widi-nota-summary-row">
              <span>Status Cucian</span>
              <span>{invoice.status}</span>
            </div>
            <div className="widi-nota-summary-row">
              <span>Status Bayar</span>
              <span>{invoice.payment_status}</span>
            </div>
            <div className="widi-nota-summary-row is-total">
              <span>Total Bayar</span>
              <span>{formatRupiah(invoice.total)}</span>
            </div>
          </div>
        </div>

        <div className="widi-nota-terms">
          <div className="widi-nota-terms-title">Syarat &amp; Ketentuan</div>
          <ol>
            <li>
              <strong>Self Service:</strong> lepas alas kaki sebelum masuk area steril mesin, pilih mesin kosong,
              baca petunjuk pada mesin, masukkan koin sesuai layanan, dan selesaikan pencucian setelah siklus mesin
              berakhir.
            </li>
            <li>
              Batas simpan cucian maksimal <strong>7 hari</strong> sejak estimasi selesai.
            </li>
            <li>
              Komplain maksimal <strong>1x24 jam</strong> setelah pengambilan dengan membawa nota ini.
            </li>
          </ol>
        </div>

        <div className="widi-nota-thanks">Terima kasih telah memilih Widi Laundry Coin Gatsu!</div>
      </div>
    </section>
  );
}
