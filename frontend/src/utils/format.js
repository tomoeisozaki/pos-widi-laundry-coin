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

export function buildWhatsappMessage(order, storeName = 'Widi Laundry Coin') {
  const est = formatTimeIndo(order.estimated_ready_at);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const publicToken = order.public_token || order.token || order.invoice_token;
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
    `${origin}/invoice/${publicToken}`,
    `Terima kasih, ${storeName}`
  ]
    .filter(Boolean)
    .join('\n');
}
