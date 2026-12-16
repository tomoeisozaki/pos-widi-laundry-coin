import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWhatsappMessage } from '../src/utils/format.js';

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
