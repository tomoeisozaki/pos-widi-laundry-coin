import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWhatsappInvoiceMessage, buildWhatsappMessage } from '../src/utils/format.js';

test('whatsapp message keeps core fields and includes the tokenized invoice link', () => {
  const message = buildWhatsappMessage(
    {
      customer_name: 'Sari',
      no_order: 'WLG-20261215-001',
      invoice_token: 'abc123',
      status: 'Diterima',
      layanan: 'Cuci Kering',
      berat_kg: 5,
      jumlah_mesin: 1,
      jumlah_koin: 3,
      total: 25000,
      payment_status: 'Belum bayar',
      estimated_ready_at: '2026-12-15T10:30:00Z'
    },
    'Widi Laundry Coin'
  );

  assert.match(message, /^Halo Kak Sari,/);
  assert.match(message, /WLG-20261215-001/);
  assert.match(message, /Cuci Kering/);
  assert.match(message, /Rp 25\.000 \(Belum bayar\)/);
  assert.match(message, /Cek nota & status cucian:\n\/invoice\/abc123\n/);
  assert.match(message, /Terima kasih, Widi Laundry Coin$/);
});

test('whatsapp message prefers public_token or token when present', () => {
  const message = buildWhatsappMessage({
    customer_name: 'Budi',
    no_order: 'WLG-1',
    public_token: 'pub999',
    token: 'tok888',
    invoice_token: 'inv777',
    status: 'Siap diambil',
    layanan: 'Cuci',
    berat_kg: 2,
    jumlah_mesin: 1,
    jumlah_koin: 1,
    total: 10000,
    payment_status: 'Lunas'
  });
  assert.match(message, /\/invoice\/pub999\n/);
});

test('electronic invoice draft uses actual sachet count and includes a tracking link', () => {
  const message = buildWhatsappInvoiceMessage({
    no_order: 'WLG-TEST-001', invoice_token: 'nota-1', customer_name: 'Pelanggan Demo',
    customer_phone: '080000000000', created_at: '2026-12-17T10:00:00Z',
    estimated_ready_at: '2026-12-17T12:00:00Z', status: 'Diterima',
    layanan: 'Kering + Turunin', jumlah_mesin: 2, jumlah_koin: 2,
    harga_per_mesin: 15000, biaya_layanan: 30000,
    sabun_qty: 3, biaya_sabun: 6000, pelembut_qty: 0,
    total: 36000, metode_bayar: 'QRIS', payment_status: 'Lunas'
  }, { name: 'Widi Laundry Coin Gatsu', terms: 'Bawa nota saat mengambil cucian.' });
  assert.match(message, /NOTA ELEKTRONIK/);
  assert.match(message, /Kering \+ Turunin · 2 mesin · 2 koin/);
  assert.match(message, /Sabun · 3 sachet\n  @ Rp 2\.000\/sachet · Rp 6\.000/);
  assert.doesNotMatch(message, /Pelembut|080000000000/);
  assert.match(message, /Total tagihan: Rp 36\.000/);
  assert.match(message, /Sisa tagihan: Rp 0/);
  assert.match(message, /Syarat dan ketentuan/);
  assert.match(message, /\/invoice\/nota-1/);
});
