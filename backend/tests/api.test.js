import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { BUSINESS_DEFAULTS } from '../src/config/defaults.js';

describe('Widi Laundry POS API (T01-T08)', () => {
  let server;
  let baseUrl;
  let tmpDir;
  let createdOrder;

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'widi-pos-test-'));
    const dbPath = path.join(tmpDir, 'db.json');
    process.env.OWNER_PIN = '123456';
    // Rate limit diuji terpisah di T14; suite utama jangan sampai kena 429.
    process.env.RATE_LIMIT_MAX = '10000';
    const app = createApp({ dbPath });
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('T01: calculates 2 machines & Rp50.000 for 9kg Cuci + Kering + Turunin, rejects empty/0 weight', async () => {
    for (const berat of [0, '', null, undefined]) {
      const badRes = await fetch(`${baseUrl}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ berat_kg: berat, layanan: 'Cuci + Kering + Turunin' })
      });
      assert.equal(badRes.status, 400, `berat_kg ${String(berat)} harus ditolak`);
      const badJson = await badRes.json();
      assert.equal(badJson.status, 'fail');
    }

    const okRes = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Sari',
        berat_kg: 9,
        layanan: 'Cuci + Kering + Turunin',
        sabun: false,
        pelembut: false,
        metode_bayar: 'Bayar nanti'
      })
    });
    assert.equal(okRes.status, 201);
    const okJson = await okRes.json();
    createdOrder = okJson.data;
    assert.equal(createdOrder.jumlah_mesin, 2);
    assert.equal(createdOrder.jumlah_koin, 4);
    assert.equal(createdOrder.total, 50000);
    assert.equal(createdOrder.payment_status, 'Belum bayar');
  });

  it('T02: rejects saving phone without consent, stores with consent, searches customer', async () => {
    const noConsentRes = await fetch(`${baseUrl}/customers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Budi', phone: '08123456789', consent: false })
    });
    assert.equal(noConsentRes.status, 400);

    const consentRes = await fetch(`${baseUrl}/customers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Budi', phone: '08123456789', segment: 'Anak kos', consent: true })
    });
    assert.equal(consentRes.status, 201);

    const searchRes = await fetch(`${baseUrl}/customers?q=08123456789`);
    const searchJson = await searchRes.json();
    assert.equal(searchJson.data.length, 1);
    assert.equal(searchJson.data[0].name, 'Budi');

    const duplicateRes = await fetch(`${baseUrl}/customers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Budi Lain', phone: '08123456789', segment: 'Anak kos', consent: true })
    });
    assert.equal(duplicateRes.status, 409);
    assert.equal(
      (await duplicateRes.json()).message,
      'Nomor WhatsApp ini sudah terdaftar di daftar pelanggan.'
    );
  });

  it('T02b: updates and deletes a customer', async () => {
    const headers = { 'Content-Type': 'application/json' };
    const createRes = await fetch(`${baseUrl}/customers`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'Sinta', phone: '081200000002', segment: 'Anak kos', consent: true })
    });
    assert.equal(createRes.status, 201);
    const { data: created } = await createRes.json();

    const badRes = await fetch(`${baseUrl}/customers/${created.id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ name: 'Sinta', phone: '081200000002', consent: false })
    });
    assert.equal(badRes.status, 400);

    const updateRes = await fetch(`${baseUrl}/customers/${created.id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        name: 'Sinta Dewi',
        phone: '081200000003',
        segment: 'Ibu rumah tangga',
        consent: true
      })
    });
    assert.equal(updateRes.status, 200);
    const { data: updated } = await updateRes.json();
    assert.equal(updated.name, 'Sinta Dewi');
    assert.equal(updated.phone, '081200000003');
    assert.equal(updated.segment, 'Ibu rumah tangga');

    const deleteRes = await fetch(`${baseUrl}/customers/${created.id}`, { method: 'DELETE' });
    assert.equal(deleteRes.status, 200);

    const afterRes = await fetch(`${baseUrl}/customers?q=${created.id}`);
    const afterJson = await afterRes.json();
    assert.equal(afterJson.data.length, 0);
  });

  it('T03: advances order status pipeline and records timestamps', async () => {
    for (const nextStatus of ['Dicuci', 'Dikeringkan', 'Siap diambil', 'Sudah diambil']) {
      const res = await fetch(`${baseUrl}/orders/${createdOrder.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.data.status, nextStatus);
      assert.ok(body.data.status_history.some((h) => h.status === nextStatus && h.timestamp));
    }
  });

  it('T04: confirms QRIS payment, exposes public invoice without phone, rejects wrong token', async () => {
    const payRes = await fetch(`${baseUrl}/orders/${createdOrder.id}/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ metode_bayar: 'QRIS' })
    });
    assert.equal(payRes.status, 200);
    const payJson = await payRes.json();
    assert.equal(payJson.data.payment_status, 'Lunas');

    const invRes = await fetch(`${baseUrl}/invoices/${createdOrder.invoice_token}`);
    assert.equal(invRes.status, 200);
    const invJson = await invRes.json();
    assert.equal(invJson.data.invoice.no_order, createdOrder.no_order);
    assert.equal('customer_phone' in invJson.data.invoice, false);

    const wrongRes = await fetch(`${baseUrl}/invoices/token-ngawur`);
    assert.equal(wrongRes.status, 404);
  });

  it('T06: rejects inverted date range and exports CSV', async () => {
    const badRange = await fetch(`${baseUrl}/reports?from=2026-12-10&to=2026-12-01`);
    assert.equal(badRange.status, 400);

    const csvRes = await fetch(`${baseUrl}/reports/export`);
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('no_order'));
    assert.ok(csvText.includes(createdOrder.no_order));
  });

  it('keeps sachet counts independent of machine count on a Kering + Turunin order', async () => {
    const postOrder = (body) => fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const dryOrder = { service_id: 'kering', berat_kg: 8.01, jasa_turunin: true, sabun_qty: 3, pelembut_qty: 1 };
    assert.equal((await postOrder({ ...dryOrder, sabun_qty: 1.5 })).status, 400);
    const response = await postOrder(dryOrder);
    assert.equal(response.status, 201);
    const { data: order } = await response.json();
    assert.equal(order.layanan, 'Kering + Turunin');
    assert.equal(order.customer_segment, null);
    assert.equal(order.jumlah_mesin, 2);
    assert.equal(order.jumlah_koin, 2);
    assert.equal(order.biaya_sabun, 6000);
    assert.equal(order.biaya_pelembut, 2000);
    assert.equal(order.total, 38000);
    assert.deepEqual(order.status_pipeline, ['Diterima', 'Dikeringkan', 'Siap diambil', 'Sudah diambil']);
    const next = await fetch(`${baseUrl}/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Dikeringkan' })
    });
    assert.equal(next.status, 200);
    const invoice = await fetch(`${baseUrl}/invoices/${order.invoice_token}`);
    assert.equal(invoice.status, 200);
    const { data } = await invoice.json();
    assert.equal(data.invoice.sabun_qty, 3);
    assert.equal(data.invoice.pelembut_qty, 1);

    const washOrder = await postOrder({ service_id: 'cuci', berat_kg: 8, jasa_turunin: true, sabun: true });
    assert.equal(washOrder.status, 201);
    const { data: wash } = await washOrder.json();
    assert.equal(wash.jumlah_mesin, 1);
    assert.equal(wash.jumlah_koin, 1);
    assert.equal(wash.total, 17000);
    assert.deepEqual(wash.status_pipeline, ['Diterima', 'Dicuci', 'Siap diambil', 'Sudah diambil']);
  });

  it('T07: rejects wrong owner PIN, updates service price and adds staff with valid PIN', async () => {
    const badPin = await fetch(`${baseUrl}/settings/services`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '999999', services: [{ id: 'cuci', price: 12000 }] })
    });
    assert.equal(badPin.status, 403);

    const goodPin = await fetch(`${baseUrl}/settings/services`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pin: '123456',
        services: [{ id: 'cuci', price: 12000 }],
        new_staff: { name: 'Raka', role: 'Kasir' }
      })
    });
    assert.equal(goodPin.status, 200);
    const updated = await goodPin.json();
    assert.equal(updated.data.services.find((s) => s.id === 'cuci').price, 12000);
    assert.ok(updated.data.staff.some((s) => s.name === 'Raka'));
  });

  it('T07b: POST /settings/staff stores the employee and the next GET returns it', async () => {
    const headers = { 'Content-Type': 'application/json' };
    const before = await (await fetch(`${baseUrl}/settings`)).json();

    const badPin = await fetch(`${baseUrl}/settings/staff`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ pin: '999999', name: 'Sinta' })
    });
    assert.equal(badPin.status, 403);

    const createRes = await fetch(`${baseUrl}/settings/staff`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ pin: '123456', name: 'Sinta', role: 'Kasir' })
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).data;
    assert.match(created.id, /^STF-\d{2,}$/);
    assert.equal(created.name, 'Sinta');
    assert.equal(created.role, 'Kasir');

    const after = await (await fetch(`${baseUrl}/settings`)).json();
    assert.equal(after.data.staff.length, before.data.staff.length + 1);
    assert.ok(after.data.staff.some((s) => s.id === created.id && s.name === 'Sinta'));
  });

  it('T07c: returns a clear error when the staff INSERT fails', async () => {
    const fakeStore = {
      read: async () => ({ settings: { staff: [] }, customers: [], orders: [] }),
      update: async (mutator) => mutator({ settings: { staff: [] }, customers: [], orders: [] }),
      addStaff: async () => {
        throw new Error('insert ditolak Supabase');
      }
    };
    const fakeServer = http.createServer(createApp({ store: fakeStore }));
    await new Promise((resolve) => fakeServer.listen(0, '127.0.0.1', resolve));
    const { port } = fakeServer.address();

    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/v1/settings/staff`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: '123456', name: 'Tes', role: 'Kasir' })
      });
      assert.equal(res.status, 500);
      const body = await res.json();
      assert.equal(body.status, 'fail');
      assert.match(body.message, /Gagal menyimpan karyawan/);
      // Detail error database tidak boleh bocor ke client.
      assert.doesNotMatch(body.message, /insert ditolak Supabase/);
    } finally {
      await new Promise((resolve) => fakeServer.close(resolve));
    }
  });

  it('T07d: changes the owner PIN permanently and requires 6 digits', async () => {
    const headers = { 'Content-Type': 'application/json' };
    const shortPin = await fetch(`${baseUrl}/settings/pin`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ oldPin: '123456', newPin: '12345' })
    });
    assert.equal(shortPin.status, 400);

    const letters = await fetch(`${baseUrl}/settings/pin`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ oldPin: '123456', newPin: '65a321' })
    });
    assert.equal(letters.status, 400);

    const wrongOld = await fetch(`${baseUrl}/settings/pin`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ oldPin: '000000', newPin: '654321' })
    });
    assert.equal(wrongOld.status, 401);
    assert.equal((await wrongOld.json()).message, 'PIN lama salah.');

    const okRes = await fetch(`${baseUrl}/settings/pin`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ oldPin: '123456', newPin: '654321' })
    });
    assert.equal(okRes.status, 200);

    const oldPinRes = await fetch(`${baseUrl}/settings/staff`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ pin: '123456', name: 'PIN Lama' })
    });
    assert.equal(oldPinRes.status, 403);

    const newPinRes = await fetch(`${baseUrl}/settings/staff`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ pin: '654321', name: 'PIN Baru' })
    });
    assert.equal(newPinRes.status, 201);
    assert.equal((await newPinRes.json()).data.name, 'PIN Baru');
  });

  it('T07e: deletes staff only with the current 6-digit PIN', async () => {
    const headers = { 'Content-Type': 'application/json' };
    const createRes = await fetch(`${baseUrl}/settings/staff`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ pin: '654321', name: 'Hapus Saya', role: 'Kasir' })
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).data;

    const letters = await fetch(`${baseUrl}/settings/staff/${created.id}`, {
      method: 'DELETE',
      headers,
      body: JSON.stringify({ pin: 'abc123' })
    });
    assert.equal(letters.status, 400);

    const wrongPin = await fetch(`${baseUrl}/settings/staff/${created.id}`, {
      method: 'DELETE',
      headers,
      body: JSON.stringify({ pin: '123456' })
    });
    assert.equal(wrongPin.status, 403);

    const okRes = await fetch(`${baseUrl}/settings/staff/${created.id}`, {
      method: 'DELETE',
      headers,
      body: JSON.stringify({ pin: '654321' })
    });
    assert.equal(okRes.status, 200);
    assert.equal((await okRes.json()).data.name, 'Hapus Saya');

    const after = await (await fetch(`${baseUrl}/settings`)).json();
    assert.equal(after.data.staff.some((s) => s.id === created.id), false);

    const missing = await fetch(`${baseUrl}/settings/staff/${created.id}`, {
      method: 'DELETE',
      headers,
      body: JSON.stringify({ pin: '654321' })
    });
    assert.equal(missing.status, 404);
  });

  async function withNoAiService(run) {
    const previousUrl = process.env.AI_SERVICE_URL;
    // Port 1 tidak mungkin dipakai server: hasil tes tidak bergantung pada AI service lokal.
    process.env.AI_SERVICE_URL = 'http://127.0.0.1:1';
    try {
      return await run();
    } finally {
      if (previousUrl === undefined) delete process.env.AI_SERVICE_URL;
      else process.env.AI_SERVICE_URL = previousUrl;
    }
  }

  it('T08: assistant endpoint falls back gracefully when ai-service is offline', async () => {
    const body = await withNoAiService(async () => {
      const res = await fetch(`${baseUrl}/assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Berapa tarif cuci dan jam buka?' })
      });
      assert.equal(res.status, 200);
      return res.json();
    });
    assert.ok(body.data.reply.length > 0);
    assert.equal(body.data.ai_online, false);
  });

  it('offline assistant rejects the reviewed outside-domain questions', async () => {
    const rows = fs.readFileSync(new URL('../../ai-service/data/luar_topik_uji.csv', import.meta.url), 'utf8').trim().split('\n').slice(1);
    await withNoAiService(async () => {
      for (const row of rows) {
        const message = row.slice(0, row.lastIndexOf(','));
        const response = await fetch(`${baseUrl}/assistant`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message })
        });
        const { data } = await response.json();
        assert.equal(data.in_domain, false, message);
        assert.equal(data.intent, 'out_of_domain', message);
      }
    });
  });

  it('offline assistant accepts combined acknowledgments without allowing unrelated questions', async () => {
    await withNoAiService(async () => {
      for (const [message, intent] of [
        ['oke terima kasih', 'tanggapan'],
        ['Baik, makasih ya!', 'tanggapan'],
        ['oke terima kasih, siapa presiden Amerika?', 'out_of_domain']
      ]) {
        const response = await fetch(`${baseUrl}/assistant`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message })
        });
        const { data } = await response.json();
        assert.equal(data.intent, intent, message);
        assert.equal(data.source, 'fallback');
      }
    });
  });

  it('T08b: forwards questions to AI service /ask and maps its answer to reply', async () => {
    let received = null;
    let receivedKey = null;
    const aiServer = http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        received = JSON.parse(body);
        receivedKey = req.headers['x-internal-key'];
        const { question } = received;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          available: true,
          in_domain: true,
          intent: 'tarif',
          confidence: 0.91,
          answer: `Jawaban AI untuk: ${question}`
        }));
      });
    });
    await new Promise((resolve) => aiServer.listen(0, '127.0.0.1', resolve));

    const previousUrl = process.env.AI_SERVICE_URL;
    const previousKey = process.env.INTERNAL_AI_KEY;
    process.env.AI_SERVICE_URL = `http://127.0.0.1:${aiServer.address().port}`;
    process.env.INTERNAL_AI_KEY = 'kunci-uji-internal';
    try {
      const res = await fetch(`${baseUrl}/assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Berapa tarif cuci?' })
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.data.reply, 'Jawaban AI untuk: Berapa tarif cuci?');
      assert.equal(body.data.intent, 'tarif');
      assert.equal(body.data.ai_online, true);
      // Ringkasan data toko ikut terkirim agar Gemini bisa menjawab pertanyaan analitik.
      assert.equal(typeof received.store_context.customers.total, 'number');
      assert.equal(typeof received.store_context.revenue.today.revenue, 'number');
      assert.equal(typeof received.store_context.operations.active_orders, 'number');
      // ai-service menerima kunci internal agar request dari luar backend ditolak.
      assert.equal(receivedKey, 'kunci-uji-internal');
      const log = JSON.parse(fs.readFileSync(path.join(tmpDir, 'db.json'), 'utf8')).ai_inferences.at(-1);
      assert.equal(log.intent, 'tarif');
      assert.equal(log.confidence, 0.91);
      assert.equal(log.ai_online, true);
      assert.equal(log.task, 'intent');
      assert.ok(!('question' in log) && !('reply' in log));
    } finally {
      if (previousUrl === undefined) delete process.env.AI_SERVICE_URL;
      else process.env.AI_SERVICE_URL = previousUrl;
      if (previousKey === undefined) delete process.env.INTERNAL_AI_KEY;
      else process.env.INTERNAL_AI_KEY = previousKey;
      await new Promise((resolve) => aiServer.close(resolve));
    }
  });

  it('proxies sentiment and logs its decision, and reports dashboard availability', async () => {
    const stub = http.createServer((req, res) => {
      if (req.url === '/_stcore/health') return res.end('ok');
      if (req.url === '/predict-sentiment') {
        assert.equal(req.method, 'POST');
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ sentiment: 'positif', confidence: 0.81 }));
      }
      res.writeHead(404).end();
    });
    await new Promise((resolve) => stub.listen(0, '127.0.0.1', resolve));
    const previousAi = process.env.AI_SERVICE_URL;
    const previousDashboard = process.env.STREAMLIT_URL;
    process.env.AI_SERVICE_URL = process.env.STREAMLIT_URL = `http://127.0.0.1:${stub.address().port}`;
    try {
      const result = await fetch(`${baseUrl}/assistant/sentiment`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Hasil cucian bersih' })
      });
      assert.equal(result.status, 200);
      assert.equal((await result.json()).data.sentiment, 'positif');
      const log = JSON.parse(fs.readFileSync(path.join(tmpDir, 'db.json'), 'utf8')).ai_inferences.at(-1);
      assert.equal(log.task, 'sentiment');
      assert.equal(log.intent, 'positif');
      const health = await fetch(`${baseUrl}/reports/dashboard-health`);
      assert.equal((await health.json()).data.available, true);
      process.env.STREAMLIT_URL = 'http://127.0.0.1:1';
      const unavailable = await fetch(`${baseUrl}/reports/dashboard-health`);
      assert.equal((await unavailable.json()).data.available, false);
    } finally {
      if (previousAi === undefined) delete process.env.AI_SERVICE_URL;
      else process.env.AI_SERVICE_URL = previousAi;
      if (previousDashboard === undefined) delete process.env.STREAMLIT_URL;
      else process.env.STREAMLIT_URL = previousDashboard;
      await new Promise((resolve) => stub.close(resolve));
    }
  });

  it('T08c: assistant offline still answers analytics from stored data', async () => {
    const body = await withNoAiService(async () => {
      const res = await fetch(`${baseUrl}/assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Berapa omzet hari ini dan jumlah pelanggan?' })
      });
      assert.equal(res.status, 200);
      return res.json();
    });
    assert.equal(body.data.ai_online, false);
    assert.equal(body.data.intent, 'rekap_data');
    assert.match(body.data.reply, /omzet Rp/);
    assert.match(body.data.reply, /Pelanggan terdaftar \d+/);
  });

  it('T08d: chatbot Kasir tetap menjawab layanan tanpa menerima konteks laporan', async () => {
    const inputs = [];
    let logAttempts = 0;
    const ai = http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        inputs.push(JSON.parse(body));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ answer: 'Jawaban layanan', intent: 'harga_layanan' }));
      });
    });
    const db = { settings: BUSINESS_DEFAULTS, customers: [], orders: [] };
    const app = http.createServer(createApp({
      store: {
        read: async () => db,
        recordInference: async () => {
          logAttempts += 1;
          throw new Error('Tabel ai_inferences belum tersedia');
        },
        verifyToken: async (token) => ({
          app_metadata: token === 'owner-uji' ? { role: 'owner' } : {},
          user_metadata: { role: 'owner' }
        })
      }
    }));
    await new Promise((resolve) => ai.listen(0, '127.0.0.1', resolve));
    await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
    const previousUrl = process.env.AI_SERVICE_URL;
    process.env.AI_SERVICE_URL = `http://127.0.0.1:${ai.address().port}`;
    const ask = (token, message) => fetch(`http://127.0.0.1:${app.address().port}/api/v1/assistant`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message })
    });
    try {
      const service = await ask('kasir-uji', 'Pelanggan tanya tarif cuci per mesin');
      assert.equal(service.status, 200);
      assert.equal((await service.json()).data.ai_online, true);
      assert.equal(inputs[0].store_context, null);

      const forbidden = await ask('kasir-uji', 'Berapa omzet hari ini?');
      assert.equal(forbidden.status, 403);
      assert.equal(inputs.length, 1);

      const owner = await ask('owner-uji', 'Berapa omzet hari ini?');
      assert.equal(owner.status, 200);
      assert.equal(typeof inputs[1].store_context.revenue.today.revenue, 'number');
      assert.equal(logAttempts, 2);
    } finally {
      if (previousUrl === undefined) delete process.env.AI_SERVICE_URL;
      else process.env.AI_SERVICE_URL = previousUrl;
      await Promise.all([ai, app].map((server) => new Promise((resolve) => server.close(resolve))));
    }
  });

  it('T09: reset-pin hanya menerima PIN 6 digit dan butuh verifikasi kata sandi', async () => {
    const post = (body) =>
      fetch(`${baseUrl}/settings/reset-pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

    const badPin = await post({ email: 'owner@example.com', password: 'rahasia', newPin: '12ab' });
    assert.equal(badPin.status, 400);

    const noPassword = await post({ email: 'owner@example.com', password: '', newPin: '654321' });
    assert.equal(noPassword.status, 400);

    const valid = await post({ email: 'owner@example.com', password: 'rahasia', newPin: '654321' });
    // Tanpa Supabase: 503; dengan Supabase: 401 karena kata sandi uji tidak valid.
    assert.ok([401, 503].includes(valid.status), `status tak terduga: ${valid.status}`);
  });

  it('T10: verify-pin memeriksa PIN owner aktif sebelum membuat PIN baru', async () => {
    const post = (body) =>
      fetch(`${baseUrl}/settings/verify-pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

    const invalid = await post({ pin: '12ab' });
    assert.equal(invalid.status, 400);

    const wrong = await post({ pin: '000000' });
    assert.equal(wrong.status, 403);
    assert.equal((await wrong.json()).message, 'PIN owner salah');

    // PIN aktif saat ini 654321 (diubah pada T07d).
    const ok = await post({ pin: '654321' });
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).data.valid, true);
  });

  it('T11: PIN yang salah berkali-kali dari IP yang sama diblokir sementara', async () => {
    const post = (pin) =>
      fetch(`${baseUrl}/settings/verify-pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin })
      });

    let limited = false;
    for (let attempt = 0; attempt < 15 && !limited; attempt += 1) {
      const res = await post('000001');
      if (res.status === 429) limited = true;
      else assert.equal(res.status, 403);
    }
    assert.equal(limited, true, 'rate limit PIN tidak aktif');

    // Selama jendela blokir, PIN benar pun ditolak.
    const correctWhileLimited = await post('654321');
    assert.equal(correctWhileLimited.status, 429);
  });

  it('T12: reset-pin menolak akun non-Owner dan email yang berbeda dari sesi', async () => {
    const db = { settings: { staff: [], owner_pin: '123456' }, customers: [], orders: [] };
    const makeStore = (user) => ({
      read: async () => JSON.parse(JSON.stringify(db)),
      update: async (mutator) => mutator(JSON.parse(JSON.stringify(db))),
      verifyToken: async () => user
    });
    const callReset = async (user, body) => {
      const server = http.createServer(createApp({ store: makeStore(user) }));
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address();
      try {
        return await fetch(`http://127.0.0.1:${port}/api/v1/settings/reset-pin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-uji' },
          body: JSON.stringify(body)
        });
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    };

    const asKasir = await callReset(
      { id: 'u1', email: 'kasir@example.com', app_metadata: {} },
      { email: 'kasir@example.com', password: 'rahasia', newPin: '111111' }
    );
    assert.equal(asKasir.status, 403);
    assert.match((await asKasir.json()).message, /Hanya akun Owner/);

    const differentEmail = await callReset(
      { id: 'u2', email: 'owner@example.com', app_metadata: {} },
      { email: 'kasir@example.com', password: 'rahasia', newPin: '111111' }
    );
    assert.equal(differentEmail.status, 403);
    assert.match((await differentEmail.json()).message, /harus sama dengan akun Owner/);
  });

  it('T13: /api-docs menyajikan Swagger UI publik dengan spesifikasi OpenAPI lengkap', async () => {
    const res = await fetch(`${baseUrl.replace('/api/v1', '')}/api-docs/`);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /swagger-ui/i);

    const { openapiSpec } = await import('../src/docs/openapi.js');
    assert.equal(openapiSpec.components.securitySchemes.bearerAuth.scheme, 'bearer');
    for (const route of [
      '/health', '/services', '/customers', '/orders', '/invoices/{token}',
      '/reports', '/reports/export', '/settings', '/settings/staff',
      '/settings/pin', '/settings/verify-pin', '/settings/reset-pin',
      '/assistant', '/assistant/ask'
    ]) {
      assert.ok(openapiSpec.paths[route], `path ${route} belum ada di OpenAPI`);
    }
  });

  it('T14: general rate limiter membalas 429 setelah batas RATE_LIMIT_MAX, helmet dan CORS aktif', async () => {
    const previousMax = process.env.RATE_LIMIT_MAX;
    // Preflight OPTIONS juga melewati limiter: 1 GET + 2 preflight = kuota 3.
    process.env.RATE_LIMIT_MAX = '3';
    const serverLimit = http.createServer(createApp({ dbPath: path.join(tmpDir, 'db.json') }));
    await new Promise((resolve) => serverLimit.listen(0, '127.0.0.1', resolve));
    const limitBase = `http://127.0.0.1:${serverLimit.address().port}/api/v1`;
    const preflight = (origin) =>
      fetch(`${limitBase}/health`, {
        method: 'OPTIONS',
        headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' }
      });
    try {
      const first = await fetch(`${limitBase}/health`);
      assert.equal(first.status, 200);
      assert.equal(first.headers.get('x-content-type-options'), 'nosniff');

      // Dev: localhost boleh, domain publik asing tidak mendapat header CORS.
      assert.equal((await preflight('http://localhost:5173')).headers.get('access-control-allow-origin'), 'http://localhost:5173');
      assert.equal((await preflight('https://jahat.example')).headers.get('access-control-allow-origin'), null);

      const statusPreflight = await fetch(`${limitBase}/orders/order-uji/status`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'http://localhost:5173',
          'Access-Control-Request-Method': 'PATCH',
          'Access-Control-Request-Headers': 'authorization,content-type'
        }
      });
      assert.equal(statusPreflight.status, 204);
      assert.ok(statusPreflight.headers.get('access-control-allow-methods').split(',').includes('PATCH'));
      assert.match(statusPreflight.headers.get('access-control-allow-headers'), /authorization/i);

      // Preflight juga memakan kuota, jadi cari 429 dengan beberapa request tambahan.
      let blocked = null;
      for (let i = 0; i < 6 && !blocked; i += 1) {
        const res = await fetch(`${limitBase}/health`);
        if (res.status === 429) blocked = res;
        else assert.equal(res.status, 200);
      }
      assert.ok(blocked, 'rate limit umum tidak aktif');
      assert.equal((await blocked.json()).status, 'fail');
    } finally {
      if (previousMax === undefined) delete process.env.RATE_LIMIT_MAX;
      else process.env.RATE_LIMIT_MAX = previousMax;
      await new Promise((resolve) => serverLimit.close(resolve));
    }
  });

  it('T15: role Owner memakai app_metadata lebih dulu, bukan user_metadata yang bisa diubah klien', async () => {
    const db = { settings: { staff: [], owner_pin: '123456' }, customers: [], orders: [] };
    const callReset = async (user) => {
      const server = http.createServer(createApp({
        store: {
          read: async () => JSON.parse(JSON.stringify(db)),
          update: async (mutator) => mutator(JSON.parse(JSON.stringify(db))),
          verifyToken: async () => user
        }
      }));
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address();
      try {
        return await fetch(`http://127.0.0.1:${port}/api/v1/settings/reset-pin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-uji' },
          body: JSON.stringify({ email: user.email, password: 'rahasia', newPin: '111111' })
        });
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    };

    // Klien menaikkan user_metadata.role jadi owner: app_metadata.role kasir tetap menang.
    const escalated = await callReset({
      id: 'u1', email: 'kasir@example.com',
      app_metadata: { role: 'kasir' }, user_metadata: { role: 'owner' }
    });
    assert.equal(escalated.status, 403);

    // app_metadata.role owner menang walau user_metadata menyebut kasir: lolos cek Owner (503 = Supabase belum diset).
    const owner = await callReset({
      id: 'u2', email: 'owner@example.com',
      app_metadata: { role: 'owner' }, user_metadata: { role: 'kasir' }
    });
    assert.ok([401, 503].includes(owner.status), `status tak terduga: ${owner.status}`);
  });

  it('T16: customer submits review on public invoice, AI classifies sentiment, Owner sees summary and replies', async () => {
    const orderRes = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Rina Ulasan',
        customer_phone: '081234500099',
        consent: true,
        berat_kg: 5,
        service_id: 'cuci-kering',
        metode_bayar: 'QRIS',
        sterile_confirmed: true
      })
    });
    assert.equal(orderRes.status, 201);
    const { data: createdOrder } = await orderRes.json();

    const aiStub = http.createServer((req, res) => {
      if (req.url === '/predict-sentiment') {
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ sentiment: 'positif', confidence: 0.92 }));
      }
      res.writeHead(404).end();
    });
    await new Promise((resolve) => aiStub.listen(0, '127.0.0.1', resolve));
    const prevAi = process.env.AI_SERVICE_URL;
    process.env.AI_SERVICE_URL = `http://127.0.0.1:${aiStub.address().port}`;

    try {
      const reviewRes = await fetch(`${baseUrl}/invoices/${createdOrder.invoice_token}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ review: 'Cucian bersih sekali dan wangi!' })
      });
      assert.equal(reviewRes.status, 201);
      const { data: createdReview } = await reviewRes.json();
      assert.equal(createdReview.review_text, 'Cucian bersih sekali dan wangi!');
      assert.equal('sentiment' in createdReview, false);

      // Duplikat ulasan untuk invoice yang sama ditolak 409.
      const dupRes = await fetch(`${baseUrl}/invoices/${createdOrder.invoice_token}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ review: 'Kirim ulang lagi' })
      });
      assert.equal(dupRes.status, 409);

      // Owner melihat rangkuman + membalas ulasan.
      const summaryRes = await fetch(`${baseUrl}/reviews`);
      assert.equal(summaryRes.status, 200);
      const summaryBody = await summaryRes.json();
      assert.equal(summaryBody.data.summary.total, 1);
      assert.equal(summaryBody.data.summary.positif, 1);
      assert.equal(summaryBody.data.summary.belum_dibalas, 1);
      assert.equal(summaryBody.data.reviews[0].sentiment, 'positif');

      const replyRes = await fetch(`${baseUrl}/reviews/${createdReview.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reply: 'Terima kasih Kak Rina sudah mencuci di Widi Laundry!' })
      });
      assert.equal(replyRes.status, 200);

      // Balasan owner tampil di halaman invoice publik tanpa membocorkan nomor HP.
      const pubRes = await fetch(`${baseUrl}/invoices/${createdOrder.invoice_token}`);
      assert.equal(pubRes.status, 200);
      const pubBody = await pubRes.json();
      assert.equal(pubBody.data.invoice.customer_phone, undefined);
      assert.equal(pubBody.data.review.owner_reply, 'Terima kasih Kak Rina sudah mencuci di Widi Laundry!');
    } finally {
      if (prevAi === undefined) delete process.env.AI_SERVICE_URL;
      else process.env.AI_SERVICE_URL = prevAi;
      await new Promise((resolve) => aiStub.close(resolve));
    }
  });
});
