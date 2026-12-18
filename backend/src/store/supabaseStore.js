import { createClient } from '@supabase/supabase-js';
import { BUSINESS_DEFAULTS, defaultOwnerPin } from '../config/defaults.js';

export function createSupabaseClient(
  url = process.env.SUPABASE_URL,
  key = process.env.SUPABASE_SERVICE_ROLE_KEY
) {
  if (!url || !key) {
    throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di environment.');
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export function createSupabaseStore(client = createSupabaseClient()) {
  async function read() {
    const [settingsRes, servicesRes, customersRes, ordersRes, staffRes] = await Promise.all([
      client.from('settings').select('*').eq('id', 1).maybeSingle(),
      client.from('services').select('*').order('id', { ascending: true }),
      client.from('customers').select('*').order('created_at', { ascending: false }),
      client.from('orders').select('*').order('created_at', { ascending: false }),
      client.from('staff').select('*').order('id', { ascending: true })
    ]);

    if (settingsRes.error) throw settingsRes.error;
    if (servicesRes.error) throw servicesRes.error;
    if (customersRes.error) throw customersRes.error;
    if (ordersRes.error) throw ordersRes.error;
    if (staffRes.error) throw staffRes.error;

    const row = settingsRes.data;
    const settings = {
      store: row?.store || { ...BUSINESS_DEFAULTS.store },
      capacityKg: row?.capacity_kg ?? BUSINESS_DEFAULTS.capacityKg,
      coinValue: row?.coin_value ?? BUSINESS_DEFAULTS.coinValue,
      addons: row?.addons || { ...BUSINESS_DEFAULTS.addons },
      hours: row?.hours || { ...BUSINESS_DEFAULTS.hours },
      machines: row?.machines || { ...BUSINESS_DEFAULTS.machines },
      storageLimitDays: row?.storage_limit_days ?? BUSINESS_DEFAULTS.storageLimitDays,
      owner_pin: row?.owner_pin || defaultOwnerPin(),
      services: (servicesRes.data || []).length
        ? servicesRes.data.map((s) => ({
            id: s.id,
            name: s.name,
            price: s.price,
            coins_per_machine: s.coins_per_machine,
            mode: s.mode,
            duration_min: s.duration_min,
            description: s.description
          }))
        : BUSINESS_DEFAULTS.services.map((s) => ({ ...s })),
      staff: (staffRes.data || []).map((st) => ({ id: st.id, name: st.nama, role: st.peran }))
    };

    const customers = (customersRes.data || []).map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      segment: c.segment,
      consent: Boolean(c.consent),
      created_at: c.created_at
    }));

    const orders = (ordersRes.data || []).map((o) => ({
      ...o,
      berat_kg: Number(o.berat_kg)
    }));

    return { settings, customers, orders };
  }

  async function update(mutator) {
    const db = await read();
    const before = {
      settings: JSON.stringify(db.settings),
      customers: JSON.stringify(db.customers),
      orders: JSON.stringify(db.orders)
    };
    const next = (await mutator(db)) || db;

    // Hanya tabel yang berubah yang ditulis: simpan pelanggan tidak boleh
    // gagal karena kolom baru di tabel settings/orders belum dimigrasi.
    if (JSON.stringify(next.settings) !== before.settings) {
      const settingsPayload = {
        id: 1,
        store: next.settings.store,
        capacity_kg: next.settings.capacityKg,
        coin_value: next.settings.coinValue,
        addons: next.settings.addons,
        hours: next.settings.hours,
        machines: next.settings.machines,
        storage_limit_days: next.settings.storageLimitDays,
        owner_pin: next.settings.owner_pin || defaultOwnerPin(),
        updated_at: new Date().toISOString()
      };

      const { error: settingsErr } = await client.from('settings').upsert(settingsPayload);
      if (settingsErr) throw settingsErr;

      if (Array.isArray(next.settings.services) && next.settings.services.length > 0) {
        const { error: svcErr } = await client.from('services').upsert(
          next.settings.services.map((s) => ({
            id: s.id,
            name: s.name,
            price: s.price,
            coins_per_machine: s.coins_per_machine,
            mode: s.mode,
            duration_min: s.duration_min,
            description: s.description || null
          }))
        );
        if (svcErr) throw svcErr;
      }
    }

    if (JSON.stringify(next.customers) !== before.customers && Array.isArray(next.customers)) {
      const { error: custErr } = await client.from('customers').upsert(
        next.customers.map((c) => ({
          id: c.id,
          name: c.name,
          phone: c.phone || null,
          segment: c.segment || null,
          consent: Boolean(c.consent),
          created_at: c.created_at
        }))
      );
      if (custErr) throw custErr;
    }

    if (JSON.stringify(next.orders) !== before.orders && Array.isArray(next.orders)) {
      const { error: ordErr } = await client.from('orders').upsert(next.orders);
      if (ordErr) throw ordErr;
    }

    return next;
  }

  async function addStaff(staff) {
    const { error } = await client.from('staff').insert({
      id: staff.id,
      nama: staff.name,
      peran: staff.role
    });
    if (error) throw error;
    return staff;
  }

  async function deleteStaff(id) {
    const { error } = await client.from('staff').delete().eq('id', id);
    if (error) throw error;
  }

  async function verifyToken(token) {
    const { data, error } = await client.auth.getUser(token);
    if (error || !data?.user) return null;
    return data.user;
  }

  async function recordInference(entry) {
    const { error } = await client.from('ai_inferences').insert(entry).abortSignal(AbortSignal.timeout(2500));
    if (error) throw error;
  }

  async function listReviews() {
    const { data, error } = await client.from('customer_reviews').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function getReviewByToken(token) {
    const { data, error } = await client.from('customer_reviews').select('*').eq('invoice_token', token).maybeSingle();
    if (error) throw error;
    return data || null;
  }

  async function createReview(entry) {
    const { data, error } = await client.from('customer_reviews').insert(entry).select('*').single();
    if (error) throw error;
    return data;
  }

  async function replyReview(id, { owner_reply, replied_at }) {
    const { data, error } = await client
      .from('customer_reviews')
      .update({ owner_reply, replied_at })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    return data || null;
  }

  return {
    read,
    update,
    addStaff,
    deleteStaff,
    verifyToken,
    recordInference,
    listReviews,
    getReviewByToken,
    createReview,
    replyReview,
    client
  };
}
