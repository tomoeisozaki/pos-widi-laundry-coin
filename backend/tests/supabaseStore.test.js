import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupabaseStore } from '../src/store/supabaseStore.js';

function createFakeClient({ staffRows = [], staffError = null } = {}) {
  const inserts = [];
  const deletes = [];
  const upserts = [];

  function builder(table) {
    let deleting = false;
    const result = {
      data: table === 'staff' ? staffRows : table === 'settings' ? null : [],
      error: table === 'staff' ? staffError : null
    };
    const api = {
      select: () => api,
      order: () => api,
      eq: (column, value) => {
        if (deleting) deletes.push({ table, column, value });
        return api;
      },
      maybeSingle: () => Promise.resolve(result),
      insert: (payload) => {
        inserts.push({ table, payload });
        return Promise.resolve({ error: null });
      },
      upsert: (payload) => {
        upserts.push({ table, payload });
        return Promise.resolve({ error: null });
      },
      delete: () => {
        deleting = true;
        return api;
      },
      then: (resolve, reject) => Promise.resolve(result).then(resolve, reject)
    };
    return api;
  }

  return { client: { from: builder }, inserts, deletes, upserts };
}

test('supabase store reads staff from the staff table', async () => {
  const { client } = createFakeClient({
    staffRows: [
      { id: 'STF-01', nama: 'Dewi', peran: 'Kasir', created_at: '2026-12-01' },
      { id: 'STF-02', nama: 'Raka', peran: 'Kasir', created_at: '2026-12-02' }
    ]
  });
  const store = createSupabaseStore(client);
  const db = await store.read();
  assert.deepEqual(db.settings.staff, [
    { id: 'STF-01', name: 'Dewi', role: 'Kasir' },
    { id: 'STF-02', name: 'Raka', role: 'Kasir' }
  ]);
});

test('supabase store inserts staff with nama/peran columns', async () => {
  const { client, inserts } = createFakeClient();
  const store = createSupabaseStore(client);
  await store.addStaff({ id: 'STF-02', name: 'Raka', role: 'Kasir' });
  assert.deepEqual(inserts, [
    { table: 'staff', payload: { id: 'STF-02', nama: 'Raka', peran: 'Kasir' } }
  ]);
});

test('supabase store deletes staff by id', async () => {
  const { client, deletes } = createFakeClient();
  const store = createSupabaseStore(client);
  await store.deleteStaff('STF-01');
  assert.deepEqual(deletes, [{ table: 'staff', column: 'id', value: 'STF-01' }]);
});

test('supabase store surfaces staff query errors instead of falling back', async () => {
  const { client } = createFakeClient({ staffError: new Error('relation "staff" does not exist') });
  const store = createSupabaseStore(client);
  await assert.rejects(() => store.read(), /relation "staff" does not exist/);
});

test('supabase store writes only the changed table with customer columns', async () => {
  const { client, upserts } = createFakeClient();
  const store = createSupabaseStore(client);
  await store.update((db) => {
    db.customers.unshift({
      id: 'PLG-0001',
      name: 'Andi',
      phone: '08123456789',
      segment: 'Anak kos',
      consent: true,
      created_at: '2026-12-15T08:00:00.000Z'
    });
    return db;
  });

  // Simpan pelanggan tidak boleh menyentuh settings/orders (kolom migrasi 002/003).
  assert.deepEqual(upserts.map((u) => u.table), ['customers']);
  assert.deepEqual(upserts[0].payload, [
    {
      id: 'PLG-0001',
      name: 'Andi',
      phone: '08123456789',
      segment: 'Anak kos',
      consent: true,
      created_at: '2026-12-15T08:00:00.000Z'
    }
  ]);
});

test('supabase store skips writes when nothing changed', async () => {
  const { client, upserts } = createFakeClient();
  const store = createSupabaseStore(client);
  await store.update((db) => db);
  assert.equal(upserts.length, 0);
});

test('supabase store inserts inference metadata into its own table', async () => {
  const entry = { task: 'intent', intent: 'harga_layanan', confidence: 0.8, source: 'gemini', ai_online: true, in_domain: true };
  const calls = [];
  const store = createSupabaseStore({
    from(table) {
      return { insert(payload) {
        calls.push({ table, payload });
        return { abortSignal: async () => ({ error: null }) };
      } };
    }
  });
  await store.recordInference(entry);
  assert.deepEqual(calls, [{ table: 'ai_inferences', payload: entry }]);
});

test('supabase store inserts and updates customer_reviews without touching orders', async () => {
  const calls = [];
  const sample = {
    id: 'rev-1',
    order_id: 'ord-1',
    no_order: 'WLG-20261218-001',
    invoice_token: 'tok-1',
    customer_name: 'Sari',
    layanan: 'Cuci + Kering',
    review_text: 'Bersih dan rapi',
    sentiment: 'positif',
    confidence: 0.9,
    owner_reply: null,
    replied_at: null,
    created_at: '2026-12-18T10:00:00.000Z'
  };
  const store = createSupabaseStore({
    from(table) {
      return {
        insert(payload) {
          calls.push({ op: 'insert', table, payload });
          return { select: () => ({ single: async () => ({ data: payload, error: null }) }) };
        },
        update(payload) {
          calls.push({ op: 'update', table, payload });
          return { eq: () => ({ select: () => ({ maybeSingle: async () => ({ data: { ...sample, ...payload }, error: null }) }) }) };
        }
      };
    }
  });
  const created = await store.createReview(sample);
  assert.equal(created.id, 'rev-1');
  const replied = await store.replyReview('rev-1', { owner_reply: 'Terima kasih!', replied_at: '2026-12-18T11:00:00.000Z' });
  assert.equal(replied.owner_reply, 'Terima kasih!');
  assert.deepEqual(calls.map((c) => [c.op, c.table]), [['insert', 'customer_reviews'], ['update', 'customer_reviews']]);
});
