import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStoreContext } from '../src/services/storeContext.js';

const NOW = new Date('2026-06-15T10:00:00.000Z');

const order = (over = {}) => ({
  created_at: '2026-06-15T02:00:00.000Z',
  total: 20000,
  payment_status: 'Lunas',
  metode_bayar: 'Tunai',
  status: 'Diterima',
  layanan: 'Cuci + Kering',
  tipe_layanan: 'self_service',
  ...over
});

const db = {
  orders: [
    order(),
    order({ total: 10000, metode_bayar: 'QRIS', payment_status: 'Belum bayar', status: 'Dicuci' }),
    order({ created_at: '2026-06-10T05:00:00.000Z', total: 30000, status: 'Sudah diambil' }),
    order({ created_at: '2026-05-31T05:00:00.000Z', total: 50000, status: 'Sudah diambil' })
  ],
  customers: [
    { id: 'PLG-0001', name: 'Andi', phone: '0812', consent: true },
    { id: 'PLG-0002', name: 'Budi', phone: null, consent: false },
    { id: 'PLG-0003', name: 'Citra', phone: '0813', consent: true }
  ],
  settings: { store: { name: 'Widi Laundry Coin Gatsu' }, staff: [{ id: 'STF-01' }] }
};

const ctx = buildStoreContext(db, NOW);

test('store context splits revenue by today, last 7 days, and this month', () => {
  assert.equal(ctx.revenue.today.orders, 2);
  assert.equal(ctx.revenue.today.revenue, 30000);
  assert.equal(ctx.revenue.today.paid_orders, 1);
  assert.equal(ctx.revenue.today.paid_revenue, 20000);
  assert.equal(ctx.revenue.today.unpaid_orders, 1);
  assert.equal(ctx.revenue.today.unpaid_revenue, 10000);
  assert.deepEqual(ctx.revenue.today.payment_methods, { Tunai: 1, QRIS: 1, 'Bayar nanti': 0 });

  assert.equal(ctx.revenue.last_7_days.orders, 3);
  assert.equal(ctx.revenue.last_7_days.revenue, 60000);

  assert.equal(ctx.revenue.this_month.orders, 3);
  assert.equal(ctx.revenue.this_month.revenue, 60000);
  assert.equal(ctx.revenue.all_time.orders, 4);
  assert.equal(ctx.revenue.all_time.revenue, 110000);
});

test('store context counts customers, active orders, staff, and best sellers', () => {
  assert.equal(ctx.customers.total, 3);
  assert.equal(ctx.customers.with_consent, 2);
  // Nama ikut dikirim untuk asisten, nomor HP tidak pernah.
  assert.deepEqual(ctx.customers.customer_names, ['Andi', 'Budi', 'Citra']);
  assert.equal('phone' in ctx.customers, false);
  assert.equal(ctx.operations.active_orders, 2);
  assert.deepEqual(ctx.operations.active_by_status, { Diterima: 1, Dicuci: 1 });
  assert.equal(ctx.operations.staff_count, 1);
  assert.equal(ctx.top_services_this_month[0].name, 'Cuci + Kering');
  assert.equal(ctx.top_services_this_month[0].count, 3);
  assert.equal(ctx.top_mode_this_month, 'self_service');
});
