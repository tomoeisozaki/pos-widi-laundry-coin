export function formatRupiah(amount) {
  const num = Number(amount || 0);
  return `Rp ${num.toLocaleString('id-ID')}`;
}

export function formatShortRupiah(amount) {
  const num = Number(amount || 0);
  if (num >= 1_000_000) {
    return `Rp${(num / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  if (num >= 1_000) {
    return `Rp${Math.round(num / 1_000)} rb`;
  }
  return `Rp${num}`;
}

export function formatDateIndo(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function formatTimeIndo(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');
}

export function formatShortDate(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function normalizeWaPhone(phone) {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return `62${digits}`;
}

export function publicInvoiceUrl(order) {
  const token = order.public_token || order.token || order.invoice_token;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return token ? `${origin}/invoice/${encodeURIComponent(token)}` : '';
}

export function addonQuantity(order, addon) {
  return order[`${addon}_qty`] ?? (order[addon] ? order.jumlah_mesin : 0);
}

const invoiceDateTime = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  timeZone: 'Asia/Makassar'
});

export function buildWhatsappInvoiceMessage(invoice, store) {
  const received = invoice.created_at ? `${invoiceDateTime.format(new Date(invoice.created_at))} WITA` : '—';
  const completed = invoice.status_history?.find(({ status }) => status === 'Siap diambil' || status === 'Sudah diambil');
  const completedAt = completed?.timestamp || invoice.estimated_ready_at;
  const finish = completedAt
    ? `${completed?.timestamp ? 'Selesai' : 'Estimasi selesai'}: ${invoiceDateTime.format(new Date(completedAt))} WITA\n`
    : '';
  const details = [
    `✓ ${invoice.layanan} · ${invoice.jumlah_mesin} mesin · ${invoice.jumlah_koin} koin`,
    `  @ ${formatRupiah(invoice.harga_per_mesin)}/mesin · ${formatRupiah(invoice.biaya_layanan)}`
  ];
  for (const [addon, name] of [['sabun', 'Sabun'], ['pelembut', 'Pelembut']]) {
    const quantity = addonQuantity(invoice, addon);
    if (quantity <= 0) continue;
    const subtotal = invoice[`biaya_${addon}`];
    details.push(`✓ ${name} · ${quantity} sachet`, `  @ ${formatRupiah(subtotal / quantity)}/sachet · ${formatRupiah(subtotal)}`);
  }
  const paid = invoice.payment_status === 'Lunas';
  const url = publicInvoiceUrl(invoice);
  return [
    ['*NOTA ELEKTRONIK*', store?.name || 'Widi Laundry Coin Gatsu', store?.address, store?.whatsapp].filter(Boolean).join('\n'),
    `*Nomor nota:* ${invoice.no_order}\n*Pelanggan:* ${invoice.customer_name}\nDiterima: ${received}\n${finish}Status cucian: ${invoice.status}`,
    ['*Detail pesanan*', ...details].join('\n'),
    `*Pembayaran*\nTotal tagihan: ${formatRupiah(invoice.total)}\nMetode: ${invoice.metode_bayar}\nSisa tagihan: ${formatRupiah(paid ? 0 : invoice.total)}\nStatus: ${invoice.payment_status}`,
    store?.terms ? `*Syarat dan ketentuan*\n${store.terms}` : '',
    url ? `Lacak nota, status cucian, & beri ulasan:\n${url}` : '',
    'Terima kasih.'
  ].filter(Boolean).join('\n\n');
}

export function buildWhatsappMessage(order, storeName = 'Widi Laundry Coin') {
  const est = formatTimeIndo(order.estimated_ready_at);
  const statusLine =
    order.status === 'Siap diambil'
      ? `Cucian Anda dengan nota ${order.no_order} sudah SIAP DIAMBIL.`
      : `Nota ${order.no_order} telah kami terima (Status: ${order.status}).`;

  return [
    `Halo Kak ${order.customer_name},`,
    statusLine,
    `Layanan: ${order.layanan} (${order.berat_kg} kg, ${order.jumlah_mesin} mesin / ${order.jumlah_koin} koin)`,
    `Total: ${formatRupiah(order.total)} (${order.payment_status})`,
    order.status !== 'Siap diambil' && order.status !== 'Sudah diambil'
      ? `Estimasi selesai: pukul ${est} WITA.`
      : '',
    'Cek nota & status cucian:',
    publicInvoiceUrl(order),
    `Terima kasih, ${storeName}`
  ]
    .filter(Boolean)
    .join('\n');
}
