import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterInvoices } from '../src/utils/invoiceSearch.js';

const orders = [
  {
    id: '1',
    no_order: 'WLG-20261201-001',
    customer_name: 'Sari Wulandari',
    customer_phone: '081234560001',
    created_at: '2026-12-01T03:00:00.000Z'
  },
  {
    id: '2',
    no_order: 'WLG-20261203-002',
    customer_name: 'Budi Santoso',
    customer_phone: null,
    created_at: '2026-12-03T03:00:00.000Z'
  },
  {
    id: '3',
    no_order: 'WLG-20261202-003',
    customer_name: 'Rina Hapsari',
    customer_phone: '081234560003',
    created_at: '2026-12-02T03:00:00.000Z'
  }
];

test('daftar invoice diurutkan dari yang terbaru tanpa mengubah array asli', () => {
  const result = filterInvoices(orders, '');
  assert.deepEqual(result.map((o) => o.id), ['2', '3', '1']);
  assert.deepEqual(orders.map((o) => o.id), ['1', '2', '3']);
});

test('pencarian mencocokkan nomor nota, nama pelanggan, dan nomor HP', () => {
  assert.deepEqual(filterInvoices(orders, '20261201').map((o) => o.id), ['1']);
  assert.deepEqual(filterInvoices(orders, 'budi').map((o) => o.id), ['2']);
  assert.deepEqual(filterInvoices(orders, '081234560003').map((o) => o.id), ['3']);
  assert.deepEqual(filterInvoices(orders, '  wulandari  ').map((o) => o.id), ['1']);
});

test('pencarian tanpa hasil dan data kosong mengembalikan array kosong', () => {
  assert.deepEqual(filterInvoices(orders, 'tidak-ada'), []);
  assert.deepEqual(filterInvoices([], 'sari'), []);
  assert.deepEqual(filterInvoices(undefined, ''), []);
});
