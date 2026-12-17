/**
 * Filter riwayat invoice untuk halaman Invoice: terbaru di atas, pencarian
 * mencocokkan nomor nota, nama pelanggan, atau nomor HP.
 */
export function filterInvoices(orders, query) {
  const q = String(query || '').trim().toLowerCase();
  const sorted = [...(orders || [])].sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at)
  );
  if (!q) return sorted;
  return sorted.filter((order) =>
    [order.no_order, order.customer_name, order.customer_phone].some((field) =>
      String(field ?? '').toLowerCase().includes(q)
    )
  );
}
