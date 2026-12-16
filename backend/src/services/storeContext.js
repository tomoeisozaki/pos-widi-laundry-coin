const DAY_MS = 24 * 60 * 60 * 1000;

function summarizeOrders(orders) {
  const paid = orders.filter((o) => o.payment_status === 'Lunas');
  const revenue = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const paidRevenue = paid.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const paymentMethods = { Tunai: 0, QRIS: 0, 'Bayar nanti': 0 };
  for (const o of orders) {
    const method = o.metode_bayar || 'Tunai';
    paymentMethods[method] = (paymentMethods[method] || 0) + 1;
  }

  return {
    orders: orders.length,
    revenue,
    paid_orders: paid.length,
    paid_revenue: paidRevenue,
    unpaid_orders: orders.length - paid.length,
    unpaid_revenue: revenue - paidRevenue,
    payment_methods: paymentMethods
  };
}

function topCounts(orders, field, limit = 3) {
  const counts = new Map();
  for (const o of orders) {
    const key = o[field] || 'Tidak diketahui';
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

// Ringkasan untuk Asisten AI; angka dihitung dari store yang sedang aktif (Supabase atau db.json).
export function buildStoreContext(db, now = new Date()) {
  const orders = db.orders || [];
  const customers = db.customers || [];
  const settings = db.settings || {};
  const dayOf = (o) => String(o.created_at || '').slice(0, 10);
  const today = now.toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const weekStart = new Date(now.getTime() - 6 * DAY_MS).toISOString().slice(0, 10);

  const since = (from) => orders.filter((o) => dayOf(o) >= from);
  const monthOrders = orders.filter((o) => dayOf(o).startsWith(month));

  const activeByStatus = {};
  for (const o of orders) {
    if (o.status === 'Sudah diambil') continue;
    activeByStatus[o.status] = (activeByStatus[o.status] || 0) + 1;
  }

  return {
    generated_at: now.toISOString(),
    store: {
      name: settings.store?.name || 'Widi Laundry Coin Gatsu',
      capacity_kg: settings.capacityKg,
      coin_value: settings.coinValue
    },
    customers: {
      total: customers.length,
      with_consent: customers.filter((c) => c.consent === true && c.phone).length,
      // shortcut: hanya nama, maksimal 50, agar prompt Gemini tetap ringkas; tambah paging bila pelanggan lebih banyak.
      customer_names: customers
        .slice(0, 50)
        .map((c) => c.name)
        .filter(Boolean)
    },
    revenue: {
      today: summarizeOrders(since(today)),
      last_7_days: summarizeOrders(since(weekStart)),
      this_month: summarizeOrders(since(`${month}-01`)),
      all_time: summarizeOrders(orders)
    },
    top_services_this_month: topCounts(monthOrders, 'layanan'),
    top_mode_this_month: topCounts(monthOrders, 'tipe_layanan', 1)[0]?.name || 'Belum ada',
    operations: {
      active_orders: Object.values(activeByStatus).reduce((sum, n) => sum + n, 0),
      active_by_status: activeByStatus,
      staff_count: (settings.staff || []).length
    }
  };
}
