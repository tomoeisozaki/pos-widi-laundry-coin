import crypto from 'node:crypto';
import express from 'express';
import Joi from 'joi';
import { createClient } from '@supabase/supabase-js';
import { BUSINESS_DEFAULTS, defaultOwnerPin } from '../config/defaults.js';
import { calculateOrderTotals, getStatusPipeline, getTuruninFee, sanitizePublicInvoice } from '../services/orderCalc.js';
import { buildStoreContext } from '../services/storeContext.js';

function fail(res, statusCode, message) {
  return res.status(statusCode).json({ status: 'fail', message });
}

function withoutOwnerPin(settings = {}) {
  const copy = { ...settings };
  delete copy.owner_pin;
  return copy;
}

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const acknowledgment = String.raw`(?:ok|oke|baik|mantap|sip|siap|makasih|terima\s*kasih|thanks|thank you)`;
const shortReplyPattern = new RegExp(String.raw`^(?:hai|halo|${acknowledgment}(?:[\s,!.?]+${acknowledgment})*(?:\s+(?:ya|kak|min))?)[\s?!.,]*$`);

function validate(schema, payload) {
  const { error, value } = schema.validate(payload, { abortEarly: true, stripUnknown: true });
  if (error) return { error: error.details[0].message };
  return { value };
}

const customerSchema = Joi.object({
  name: Joi.string().trim().min(1).max(80).required().messages({
    'string.empty': 'Nama pelanggan wajib diisi',
    'any.required': 'Nama pelanggan wajib diisi'
  }),
  phone: Joi.string().trim().allow('').max(25).default(''),
  segment: Joi.string().valid(...BUSINESS_DEFAULTS.segments).default('Keluarga pasien'),
  consent: Joi.boolean().default(false)
});

function customerConsentError(value) {
  if (value.phone && value.consent !== true) {
    return 'Persetujuan pelanggan wajib dicentang untuk menyimpan nomor WhatsApp';
  }
  if (value.consent === true && !value.phone) {
    return 'Nomor WhatsApp wajib diisi jika persetujuan kontak dicentang';
  }
  return null;
}

function formatDateYmd(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function nextOrderNumber(orders, now = new Date()) {
  const ymd = formatDateYmd(now).replaceAll('-', '');
  const prefix = `WLG-${ymd}-`;
  const todayCount = orders.filter((o) => o.no_order?.startsWith(prefix)).length;
  return `${prefix}${String(todayCount + 1).padStart(3, '0')}`;
}

function occupiedMachineType(order) {
  if (order.status === 'Dikeringkan') return 'dryer';
  if (order.status === 'Diterima' && order.service_id === 'kering') return 'dryer';
  if (['Diterima', 'Dicuci'].includes(order.status)) return 'washer';
  return null;
}

function assignMachineNumbers(orders, jumlahMesin, machineCount, machineType) {
  const busy = new Set(
    orders
      .filter((order) => occupiedMachineType(order) === machineType)
      .flatMap((o) => o.machine_numbers || [])
  );
  const picked = [];
  for (let i = 1; i <= machineCount && picked.length < jumlahMesin; i += 1) {
    if (!busy.has(i)) picked.push(i);
  }
  let fallback = 1;
  while (picked.length < jumlahMesin) {
    picked.push(((fallback - 1) % machineCount) + 1);
    fallback += 1;
  }
  return picked;
}

function nextStaffId(staff = []) {
  const lastNumber = staff.reduce((max, s) => {
    const num = Number(String(s.id || '').replace(/\D/g, ''));
    return Number.isFinite(num) && num > max ? num : max;
  }, 0);
  return `STF-${String(lastNumber + 1).padStart(2, '0')}`;
}

function nextCustomerId(customers = []) {
  const lastNumber = customers.reduce((max, c) => {
    const num = Number(String(c.id || '').replace(/\D/g, ''));
    return Number.isFinite(num) && num > max ? num : max;
  }, 0);
  return `PLG-${String(lastNumber + 1).padStart(4, '0')}`;
}

const DUPLICATE_PHONE_MESSAGE = 'Nomor WhatsApp ini sudah terdaftar di daftar pelanggan.';

// Postgres 23505 = unique violation, termasuk unique index di customers.phone.
function isDuplicatePhoneError(error) {
  if (error?.code !== '23505') return false;
  const detail = `${error.details || ''} ${error.message || ''}`.toLowerCase();
  return detail.includes('phone') || detail.includes('customers');
}

function filterOrdersByRange(orders, from, to) {
  return orders.filter((o) => {
    const day = o.created_at.slice(0, 10);
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
  });
}

function buildReportSummary(orders, settings) {
  const totalOrders = orders.length;
  const totalRevenue = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const paidRevenue = orders
    .filter((o) => o.payment_status === 'Lunas')
    .reduce((sum, o) => sum + Number(o.total || 0), 0);
  const totalWeightKg = Number(orders.reduce((sum, o) => sum + Number(o.berat_kg || 0), 0).toFixed(1));
  const avgOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

  const dailyMap = new Map();
  const serviceMap = new Map();
  const paymentMap = new Map([['Tunai', 0], ['QRIS', 0], ['Bayar nanti', 0]]);

  for (const svc of settings.services) {
    serviceMap.set(svc.name, { name: svc.name, revenue: 0, count: 0 });
  }

  for (const o of orders) {
    const day = o.created_at.slice(0, 10);
    const prevDay = dailyMap.get(day) || { date: day, revenue: 0, orders: 0 };
    prevDay.revenue += Number(o.total || 0);
    prevDay.orders += 1;
    dailyMap.set(day, prevDay);

    const svcEntry = serviceMap.get(o.layanan) || { name: o.layanan, revenue: 0, count: 0 };
    svcEntry.revenue += Number(o.total || 0);
    svcEntry.count += 1;
    serviceMap.set(o.layanan, svcEntry);

    const method = o.metode_bayar || 'Tunai';
    paymentMap.set(method, (paymentMap.get(method) || 0) + 1);
  }

  const dailySeries = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  const topServices = Array.from(serviceMap.values()).sort((a, b) => b.revenue - a.revenue);
  const paymentBreakdown = Array.from(paymentMap.entries())
    .filter(([method, count]) => count > 0 || ['Tunai', 'QRIS'].includes(method))
    .map(([method, count]) => ({
      method,
      count,
      percentage: totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0
    }));

  return {
    totalOrders,
    totalRevenue,
    paidRevenue,
    totalWeightKg,
    avgOrderValue,
    dailySeries,
    topServices,
    paymentBreakdown,
    recentOrders: orders.slice(0, 10)
  };
}

function escapeCsv(val) {
  let str = String(val ?? '');
  // Cegah formula injection saat CSV dibuka di Excel/Sheets.
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  if (/[",\n]/.test(str)) return `"${str.replaceAll('"', '""')}"`;
  return str;
}

const PIN_MAX_FAILURES = 10;
const PIN_FAILURE_WINDOW_MS = 10 * 60 * 1000;
const pinFailures = new Map();

// Batasi tebak PIN 6 digit: maksimal 10 kali salah per IP dalam 10 menit.
function checkOwnerPin(req, res, expectedPin, { status = 403, message = 'PIN owner salah' } = {}) {
  const now = Date.now();
  const row = pinFailures.get(req.ip);
  const active = row && row.resetAt > now;
  if (active && row.count >= PIN_MAX_FAILURES) {
    fail(res, 429, 'Terlalu banyak percobaan PIN. Coba lagi dalam 10 menit.');
    return false;
  }
  const pin = String(req.body?.pin ?? req.body?.oldPin ?? '');
  if (pin !== String(expectedPin)) {
    pinFailures.set(req.ip, {
      count: active ? row.count + 1 : 1,
      resetAt: active ? row.resetAt : now + PIN_FAILURE_WINDOW_MS
    });
    fail(res, status, message);
    return false;
  }
  pinFailures.delete(req.ip);
  return true;
}

const OWNER_EMAIL_ALLOWLIST = (process.env.OWNER_EMAILS || '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

// Peran Owner diputuskan di server. `app_metadata.role` hanya bisa diset lewat
// service role/dashboard Supabase, jadi selalu didahulukan; `user_metadata.role`
// hanya fallback untuk akun lama (bisa diubah klien → segera migrasikan ke app_metadata).
function isOwnerAccount(user) {
  if (!user) return false;
  const appRole = String(user.app_metadata?.role || '').toLowerCase();
  if (appRole) return appRole === 'owner';
  const userRole = String(user.user_metadata?.role || '').toLowerCase();
  if (userRole) return userRole === 'owner';
  const email = String(user.email || '').toLowerCase();
  if (OWNER_EMAIL_ALLOWLIST.length > 0) return OWNER_EMAIL_ALLOWLIST.includes(email);
  return email.includes('owner');
}

export function createApiRouter(store) {
  const router = express.Router();

  async function requireAuth(req, res, next) {
    if (typeof store.verifyToken !== 'function') {
      return next();
    }
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return fail(res, 401, 'Token autentikasi tidak ditemukan');
    }
    try {
      const user = await store.verifyToken(token);
      if (!user) {
        return fail(res, 401, 'Sesi tidak valid atau telah berakhir');
      }
      req.user = user;
      return next();
    } catch {
      return fail(res, 401, 'Gagal memverifikasi token autentikasi');
    }
  }

  router.use(['/customers', '/services', '/orders', '/reports', '/settings', '/assistant', '/reviews'], requireAuth);

  // Laporan berisi omzet & data pelanggan: khusus Owner. Mode JSON lokal tanpa
  // auth (req.user kosong) tetap diizinkan agar demo dan tes tidak berubah.
  function requireOwner(req, res, next) {
    if (!req.user || isOwnerAccount(req.user)) return next();
    return fail(res, 403, 'Hanya akun Owner yang dapat mengakses laporan.');
  }

  async function recordInference(task, result) {
    // Simpan keputusan model saja. Pesan, jawaban, dan identitas pelanggan tidak dicatat.
    try {
      await store.recordInference?.({
        created_at: new Date().toISOString(),
        task,
        intent: result.intent,
        confidence: Number.isFinite(result.confidence) ? result.confidence : null,
        in_domain: typeof result.in_domain === 'boolean' ? result.in_domain : null,
        source: result.source || 'fallback',
        ai_online: result.ai_online
      });
    } catch {
      console.warn('Riwayat keputusan AI belum dapat disimpan.');
    }
  }

  async function insertStaff({ name, role }) {
    const db = await store.read();
    const staff = { id: nextStaffId(db.settings.staff), name, role };
    await store.addStaff(staff);
    return staff;
  }

  async function classifySentiment(text) {
    const aiUrl = (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
    try {
      const response = await fetch(`${aiUrl}/predict-sentiment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Internal-Key': process.env.INTERNAL_AI_KEY || '' },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(8000)
      });
      if (!response.ok) return null;
      const prediction = await response.json();
      return ['positif', 'negatif'].includes(prediction?.sentiment) ? prediction : null;
    } catch {
      return null;
    }
  }

  function sanitizePublicReview(review) {
    if (!review) return null;
    return {
      id: review.id,
      no_order: review.no_order,
      customer_name: review.customer_name,
      layanan: review.layanan,
      review_text: review.review_text,
      owner_reply: review.owner_reply || null,
      replied_at: review.replied_at || null,
      created_at: review.created_at
    };
  }

  function isMissingReviewsTable(error) {
    const code = String(error?.code || '');
    const msg = String(error?.message || '').toLowerCase();
    return code === 'PGRST205' || code === '42P01' || (msg.includes('customer_reviews') && (msg.includes('does not exist') || msg.includes('schema cache')));
  }

  function buildReviewSummary(reviews = []) {
    const total = reviews.length;
    const positif = reviews.filter((r) => r.sentiment === 'positif').length;
    const negatif = reviews.filter((r) => r.sentiment === 'negatif').length;
    const belum_dianalisis = reviews.filter((r) => !r.sentiment).length;
    const belum_dibalas = reviews.filter((r) => !r.owner_reply).length;
    return { total, positif, negatif, belum_dianalisis, belum_dibalas };
  }

  router.get('/health', asyncHandler(async (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  }));

  router.get('/reports/dashboard-health', requireOwner, asyncHandler(async (_req, res) => {
    const dashboardUrl = process.env.STREAMLIT_URL || (process.env.NODE_ENV === 'production'
      ? 'https://widi-laundry-streamlit.onrender.com'
      : 'http://127.0.0.1:8501');
    let available = false;
    try {
      const response = await fetch(new URL('/_stcore/health', dashboardUrl), { signal: AbortSignal.timeout(6000) });
      available = response.ok && (await response.text()).trim() === 'ok';
    } catch {
      // Layanan free tier mungkin sedang menyala kembali.
    }
    res.set('Cache-Control', 'no-store');
    return res.json({ status: 'success', data: { available } });
  }));

  router.get('/customers', asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const db = await store.read();
    const list = db.customers.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        c.id.toLowerCase().includes(q)
      );
    });
    res.json({ status: 'success', data: list });
  }));

  router.post('/customers', asyncHandler(async (req, res) => {
    const { error, value } = validate(customerSchema, req.body || {});
    if (error) return fail(res, 400, error);

    const consentError = customerConsentError(value);
    if (consentError) return fail(res, 400, consentError);

    const db = await store.read();
    if (value.phone && db.customers.some((c) => c.phone === value.phone)) {
      return fail(res, 409, DUPLICATE_PHONE_MESSAGE);
    }

    let created;
    try {
      await store.update((current) => {
        created = {
          id: nextCustomerId(current.customers),
          name: value.name,
          phone: value.consent ? value.phone : null,
          segment: value.segment,
          consent: Boolean(value.consent),
          created_at: new Date().toISOString()
        };
        current.customers.unshift(created);
        return current;
      });
    } catch (error) {
      if (isDuplicatePhoneError(error)) return fail(res, 409, DUPLICATE_PHONE_MESSAGE);
      throw error;
    }

    return res.status(201).json({ status: 'success', data: created });
  }));

  router.put('/customers/:id', asyncHandler(async (req, res) => {
    const { error, value } = validate(customerSchema, req.body || {});
    if (error) return fail(res, 400, error);

    const consentError = customerConsentError(value);
    if (consentError) return fail(res, 400, consentError);

    const db = await store.read();
    const target = db.customers.find((c) => c.id === req.params.id);
    if (!target) return fail(res, 404, 'Pelanggan tidak ditemukan');
    if (value.phone && db.customers.some((c) => c.id !== target.id && c.phone === value.phone)) {
      return fail(res, 409, 'Nomor WhatsApp sudah dipakai pelanggan lain');
    }

    let updated;
    try {
      await store.update((current) => {
        const row = current.customers.find((c) => c.id === req.params.id);
        if (!row) return current;
        row.name = value.name;
        row.phone = value.consent ? value.phone : null;
        row.segment = value.segment;
        row.consent = Boolean(value.consent);
        updated = row;
        return current;
      });
    } catch (error) {
      if (isDuplicatePhoneError(error)) return fail(res, 409, DUPLICATE_PHONE_MESSAGE);
      throw error;
    }

    if (!updated) return fail(res, 404, 'Pelanggan tidak ditemukan');
    return res.json({ status: 'success', data: updated });
  }));

  router.delete('/customers/:id', asyncHandler(async (req, res) => {
    const db = await store.read();
    const target = db.customers.find((c) => c.id === req.params.id);
    if (!target) return fail(res, 404, 'Pelanggan tidak ditemukan');

    // Supabase: upsert cannot remove rows, so delete the row explicitly.
    if (store.client) {
      const { error } = await store.client.from('customers').delete().eq('id', target.id);
      if (error) throw error;
    }

    await store.update((current) => {
      current.customers = current.customers.filter((c) => c.id !== target.id);
      // Keep JSON store in line with Supabase's orders.customer_id ON DELETE SET NULL.
      current.orders = current.orders.map((o) =>
        o.customer_id === target.id ? { ...o, customer_id: null } : o
      );
      return current;
    });

    return res.json({ status: 'success', data: { id: target.id } });
  }));

  router.get('/services', asyncHandler(async (_req, res) => {
    const db = await store.read();
    const { settings } = db;
    res.json({
      status: 'success',
      data: {
        services: settings.services,
        capacityKg: settings.capacityKg,
        coinValue: settings.coinValue,
        addons: settings.addons,
        turuninFee: getTuruninFee(settings.services),
        hours: settings.hours,
        machines: settings.machines,
        storageLimitDays: settings.storageLimitDays,
        paymentMethods: BUSINESS_DEFAULTS.paymentMethods,
        segments: BUSINESS_DEFAULTS.segments,
        store: settings.store
      }
    });
  }));

  router.get('/orders', asyncHandler(async (req, res) => {
    const { status, q, from, to } = req.query;
    const db = await store.read();
    let list = [...db.orders];

    if (from || to) {
      if (from && to && String(from) > String(to)) {
        return fail(res, 400, 'Rentang tanggal tidak valid: tanggal mulai melebihi tanggal akhir');
      }
      list = filterOrdersByRange(list, from, to);
    }

    if (status && status !== 'Semua') {
      if (status === 'Aktif') {
        list = list.filter((o) => o.status !== 'Sudah diambil');
      } else if (status === 'Perlu perhatian') {
        const nowIso = new Date().toISOString();
        list = list.filter(
          (o) =>
            o.status !== 'Sudah diambil' &&
            (o.payment_status === 'Belum bayar' || (o.estimated_ready_at && o.estimated_ready_at < nowIso))
        );
      } else {
        list = list.filter((o) => o.status.toLowerCase() === String(status).toLowerCase());
      }
    }

    if (q) {
      const term = String(q).trim().toLowerCase();
      list = list.filter(
        (o) =>
          o.no_order.toLowerCase().includes(term) ||
          o.customer_name.toLowerCase().includes(term)
      );
    }

    const activeWashers = db.orders
      .filter((o) => occupiedMachineType(o) === 'washer')
      .reduce((acc, o) => acc + (o.jumlah_mesin || 0), 0);
    const activeDryers = db.orders
      .filter((o) => occupiedMachineType(o) === 'dryer')
      .reduce((acc, o) => acc + (o.jumlah_mesin || 0), 0);

    return res.json({
      status: 'success',
      data: list,
      meta: {
        total: list.length,
        machines: {
          washerTotal: db.settings.machines.washerCount,
          dryerTotal: db.settings.machines.dryerCount,
          washerBusy: Math.min(activeWashers, db.settings.machines.washerCount),
          dryerBusy: Math.min(activeDryers, db.settings.machines.dryerCount)
        }
      }
    });
  }));

  router.post('/orders', asyncHandler(async (req, res) => {
    const schema = Joi.object({
      customer_id: Joi.string().trim().allow('', null).optional(),
      customer_name: Joi.string().trim().allow('').max(80).default('Pelanggan Walk-in'),
      customer_phone: Joi.string().trim().allow('', null).max(25).optional(),
      customer_segment: Joi.string().valid(...BUSINESS_DEFAULTS.segments).optional(),
      consent: Joi.boolean().default(false),
      berat_kg: Joi.number().greater(0).max(100).required().messages({
        'any.required': 'Berat wajib diisi dan lebih dari 0',
        'number.base': 'Berat wajib diisi dan lebih dari 0',
        'number.greater': 'Berat wajib diisi dan lebih dari 0',
        'number.max': 'Berat maksimal 100 kg per order'
      }),
      service_id: Joi.string().trim().optional(),
      layanan: Joi.string().trim().optional(),
      sabun: Joi.boolean().default(false),
      pelembut: Joi.boolean().default(false),
      sabun_qty: Joi.number().integer().min(0).max(2_147_483_647),
      pelembut_qty: Joi.number().integer().min(0).max(2_147_483_647),
      jasa_turunin: Joi.boolean().default(false),
      metode_bayar: Joi.string().valid('Tunai', 'QRIS', 'Bayar nanti').default('Tunai'),
      sterile_confirmed: Joi.boolean().default(true),
      kasir_name: Joi.string().trim().max(40).default('Dewi'),
      staff_id: Joi.string().trim().max(20).allow('', null).optional(),
      staff_name: Joi.string().trim().max(40).allow('', null).optional(),
      staff_code: Joi.string().trim().max(20).allow('', null).optional()
    }).or('service_id', 'layanan').messages({
      'object.missing': 'Layanan wajib dipilih'
    });

    const { error, value } = validate(schema, req.body || {});
    if (error) return fail(res, 400, error);

    const dbSnapshot = await store.read();
    const baseService = dbSnapshot.settings.services.find(
      (s) => s.id === value.service_id || s.name === value.layanan
    );
    if (!baseService) {
      return fail(res, 400, 'Layanan tidak ditemukan di katalog');
    }
    if (value.jasa_turunin && !['cuci', 'kering'].includes(baseService.id)) {
      return fail(res, 400, 'Pilih Cuci atau Kering untuk jasa tambahan Turunin.');
    }
    const service = value.jasa_turunin ? {
      ...baseService,
      name: `${baseService.name} + Turunin`,
      mode: 'jasa_petugas',
      price: baseService.price + getTuruninFee(dbSnapshot.settings.services)
    } : baseService;

    const calc = calculateOrderTotals({
      service,
      beratKg: Number(value.berat_kg),
      sabun: Boolean(value.sabun),
      pelembut: Boolean(value.pelembut),
      sabunQty: value.sabun_qty,
      pelembutQty: value.pelembut_qty,
      settings: dbSnapshot.settings
    });
    if (calc.total > 2_147_483_647) return fail(res, 400, 'Total tagihan melebihi batas penyimpanan.');

    const now = new Date();
    const nowIso = now.toISOString();
    const estimasiMenit = service.mode === 'jasa_petugas' ? 120 : service.duration_min;
    const estimatedReadyAt = new Date(now.getTime() + estimasiMenit * 60 * 1000).toISOString();
    const isPaid = value.metode_bayar !== 'Bayar nanti';

    let createdOrder;
    await store.update((db) => {
      let linkedCustomerId = value.customer_id || null;
      const cleanName = value.customer_name?.trim() || 'Pelanggan Walk-in';
      const cleanPhone = value.customer_phone?.trim() || '';
      let customerSegment = value.customer_segment ?? db.customers.find((c) => c.id === linkedCustomerId)?.segment ?? null;

      // Phone number is persisted ONLY when explicit consent is granted
      if (value.consent === true && cleanPhone) {
        let existing = db.customers.find((c) => c.id === linkedCustomerId || c.phone === cleanPhone);
        if (!existing) {
          existing = {
            id: nextCustomerId(db.customers),
            name: cleanName,
            phone: cleanPhone,
            segment: customerSegment,
            consent: true,
            created_at: nowIso
          };
          db.customers.unshift(existing);
        } else {
          existing.name = cleanName;
          customerSegment = value.customer_segment ?? existing.segment ?? null;
          existing.segment = customerSegment;
          existing.consent = true;
        }
        linkedCustomerId = existing.id;
      }

      const noOrder = nextOrderNumber(db.orders, now);
      const dryOnly = service.id === 'kering';
      const machineNumbers = assignMachineNumbers(
        db.orders,
        calc.jumlah_mesin,
        dryOnly ? db.settings.machines.dryerCount : db.settings.machines.washerCount,
        dryOnly ? 'dryer' : 'washer'
      );

      createdOrder = {
        id: crypto.randomUUID(),
        no_order: noOrder,
        invoice_token: crypto.randomBytes(8).toString('hex'),
        created_at: nowIso,
        estimated_ready_at: estimatedReadyAt,
        customer_id: linkedCustomerId,
        customer_name: cleanName,
        customer_phone: value.consent === true && cleanPhone ? cleanPhone : null,
        customer_segment: customerSegment,
        consent: Boolean(value.consent && cleanPhone),
        berat_kg: Number(value.berat_kg),
        layanan: service.name,
        service_id: service.id,
        sabun: calc.sabun_qty > 0,
        pelembut: calc.pelembut_qty > 0,
        ...calc,
        metode_bayar: value.metode_bayar,
        payment_status: isPaid ? 'Lunas' : 'Belum bayar',
        paid_at: isPaid ? nowIso : null,
        status: 'Diterima',
        status_pipeline: getStatusPipeline(service.name, service.mode),
        status_history: [
          {
            status: 'Diterima',
            timestamp: nowIso,
            note: value.sterile_confirmed
              ? 'Customer masuk area steril tanpa alas kaki, cucian ditimbang di kasir'
              : 'Order dicatat di kasir'
          }
        ],
        machine_numbers: machineNumbers,
        kasir_name: value.staff_name || value.kasir_name || 'Dewi',
        staff_id: value.staff_id || null,
        staff_code: value.staff_code || null,
        sterile_confirmed: Boolean(value.sterile_confirmed)
      };

      db.orders.unshift(createdOrder);
      return db;
    });

    return res.status(201).json({ status: 'success', data: createdOrder });
  }));

  router.get('/orders/:id', asyncHandler(async (req, res) => {
    const db = await store.read();
    const order = db.orders.find((o) => o.id === req.params.id || o.no_order === req.params.id);
    if (!order) return fail(res, 404, 'Order tidak ditemukan');
    return res.json({ status: 'success', data: order });
  }));

  router.patch('/orders/:id/status', asyncHandler(async (req, res) => {
    const schema = Joi.object({
      status: Joi.string()
        .valid(...BUSINESS_DEFAULTS.statusFlow)
        .required()
        .messages({
          'any.only': `Status harus salah satu dari: ${BUSINESS_DEFAULTS.statusFlow.join(', ')}`,
          'any.required': 'Status baru wajib diisi'
        }),
      note: Joi.string().trim().allow('').max(200).optional()
    });
    const { error, value } = validate(schema, req.body || {});
    if (error) return fail(res, 400, error);

    let updatedOrder = null;
    let errorMsg = null;

    await store.update((db) => {
      const order = db.orders.find((o) => o.id === req.params.id || o.no_order === req.params.id);
      if (!order) {
        errorMsg = { code: 404, message: 'Order tidak ditemukan' };
        return db;
      }
      if (order.status === value.status) {
        updatedOrder = order;
        return db;
      }
      const nowIso = new Date().toISOString();
      order.status = value.status;
      if (value.status === 'Siap diambil') order.ready_at = nowIso;
      if (value.status === 'Sudah diambil') order.picked_up_at = nowIso;
      order.status_history.push({
        status: value.status,
        timestamp: nowIso,
        note: value.note || `Status diperbarui ke ${value.status}`
      });
      updatedOrder = order;
      return db;
    });

    if (errorMsg) return fail(res, errorMsg.code, errorMsg.message);
    return res.json({ status: 'success', data: updatedOrder });
  }));

  router.post('/orders/:id/payment', asyncHandler(async (req, res) => {
    const schema = Joi.object({
      metode_bayar: Joi.string().valid(...BUSINESS_DEFAULTS.paymentMethods).required().messages({
        'any.only': 'Metode bayar harus Tunai atau QRIS',
        'any.required': 'Metode bayar wajib dipilih'
      })
    });
    const { error, value } = validate(schema, req.body || {});
    if (error) return fail(res, 400, error);

    let updatedOrder = null;
    await store.update((db) => {
      const order = db.orders.find((o) => o.id === req.params.id || o.no_order === req.params.id);
      if (!order) return db;
      order.metode_bayar = value.metode_bayar;
      order.payment_status = 'Lunas';
      order.paid_at = new Date().toISOString();
      updatedOrder = order;
      return db;
    });

    if (!updatedOrder) return fail(res, 404, 'Order tidak ditemukan');
    return res.json({ status: 'success', data: updatedOrder });
  }));

  router.get('/invoices/:token', asyncHandler(async (req, res) => {
    const db = await store.read();
    const order = db.orders.find((o) => o.invoice_token === req.params.token);
    if (!order) {
      return fail(res, 404, 'Invoice tidak ditemukan atau token tidak valid');
    }
    let review = null;
    if (typeof store.getReviewByToken === 'function') {
      try {
        review = sanitizePublicReview(await store.getReviewByToken(req.params.token));
      } catch (err) {
        if (!isMissingReviewsTable(err)) throw err;
      }
    }
    return res.json({
      status: 'success',
      data: {
        invoice: sanitizePublicInvoice(order),
        store: db.settings.store,
        review
      }
    });
  }));

  router.post('/invoices/:token/review', asyncHandler(async (req, res) => {
    const schema = Joi.object({
      review: Joi.string().trim().min(3).max(500).required().messages({
        'string.empty': 'Ulasan wajib diisi',
        'string.min': 'Ulasan minimal 3 karakter',
        'any.required': 'Ulasan wajib diisi'
      })
    });
    const { error, value } = validate(schema, req.body || {});
    if (error) return fail(res, 400, error);

    const db = await store.read();
    const order = db.orders.find((o) => o.invoice_token === req.params.token);
    if (!order) return fail(res, 404, 'Invoice tidak ditemukan atau token tidak valid');

    if (typeof store.createReview !== 'function') {
      return fail(res, 503, 'Penyimpanan ulasan belum tersedia.');
    }

    const existing = await store.getReviewByToken?.(req.params.token);
    if (existing) return fail(res, 409, 'Ulasan untuk nota ini sudah dikirim.');

    const prediction = await classifySentiment(value.review);
    if (prediction) {
      await recordInference('sentiment', {
        intent: prediction.sentiment,
        confidence: prediction.confidence,
        source: 'sentiment_model',
        ai_online: true
      });
    }

    const entry = {
      id: crypto.randomUUID(),
      order_id: order.id,
      no_order: order.no_order,
      invoice_token: order.invoice_token,
      customer_name: order.customer_name,
      layanan: order.layanan,
      review_text: value.review,
      sentiment: prediction?.sentiment || null,
      confidence: Number.isFinite(prediction?.confidence) ? prediction.confidence : null,
      owner_reply: null,
      replied_at: null,
      created_at: new Date().toISOString()
    };

    try {
      const created = await store.createReview(entry);
      return res.status(201).json({ status: 'success', data: sanitizePublicReview(created) });
    } catch (err) {
      if (err?.code === '23505') return fail(res, 409, 'Ulasan untuk nota ini sudah dikirim.');
      throw err;
    }
  }));

  router.get('/reviews', requireOwner, asyncHandler(async (_req, res) => {
    let reviews = [];
    if (typeof store.listReviews === 'function') {
      try {
        reviews = await store.listReviews();
      } catch (err) {
        if (!isMissingReviewsTable(err)) throw err;
      }
    }
    return res.json({
      status: 'success',
      data: {
        summary: buildReviewSummary(reviews),
        reviews
      }
    });
  }));

  router.post('/reviews/:id/reply', requireOwner, asyncHandler(async (req, res) => {
    const schema = Joi.object({
      reply: Joi.string().trim().min(1).max(500).required().messages({
        'string.empty': 'Balasan wajib diisi',
        'any.required': 'Balasan wajib diisi'
      })
    });
    const { error, value } = validate(schema, req.body || {});
    if (error) return fail(res, 400, error);

    const updated = await store.replyReview?.(req.params.id, {
      owner_reply: value.reply,
      replied_at: new Date().toISOString()
    });
    if (!updated) return fail(res, 404, 'Ulasan tidak ditemukan');
    return res.json({ status: 'success', data: updated });
  }));

  router.get('/reports', requireOwner, asyncHandler(async (req, res) => {
    const { from, to } = req.query;
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (from && !dateRegex.test(String(from))) return fail(res, 400, 'Format tanggal mulai harus YYYY-MM-DD');
    if (to && !dateRegex.test(String(to))) return fail(res, 400, 'Format tanggal akhir harus YYYY-MM-DD');
    if (from && to && String(from) > String(to)) {
      return fail(res, 400, 'Rentang tanggal tidak valid: tanggal mulai melebihi tanggal akhir');
    }

    const db = await store.read();
    const filtered = filterOrdersByRange(db.orders, from, to);
    const summary = buildReportSummary(filtered, db.settings);
    return res.json({ status: 'success', data: summary });
  }));

  router.get('/reports/export', requireOwner, asyncHandler(async (req, res) => {
    const { from, to } = req.query;
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (from && !dateRegex.test(String(from))) return fail(res, 400, 'Format tanggal mulai harus YYYY-MM-DD');
    if (to && !dateRegex.test(String(to))) return fail(res, 400, 'Format tanggal akhir harus YYYY-MM-DD');
    if (from && to && String(from) > String(to)) {
      return fail(res, 400, 'Rentang tanggal tidak valid: tanggal mulai melebihi tanggal akhir');
    }

    const db = await store.read();
    const filtered = filterOrdersByRange(db.orders, from, to);
    const header = [
      'no_order', 'tanggal', 'pelanggan', 'segmen', 'berat_kg', 'jumlah_mesin',
      'layanan', 'tipe_layanan', 'jumlah_koin', 'sabun', 'pelembut',
      'biaya_tambahan', 'total', 'metode_bayar', 'status_pembayaran', 'status_akhir',
      'sabun_qty', 'pelembut_qty', 'harga_per_mesin'
    ].join(',');
    const rows = filtered.map((o) =>
      [
        o.no_order,
        o.created_at.slice(0, 10),
        o.customer_name,
        o.customer_segment,
        o.berat_kg,
        o.jumlah_mesin,
        o.layanan,
        o.tipe_layanan,
        o.jumlah_koin,
        o.sabun,
        o.pelembut,
        o.biaya_tambahan,
        o.total,
        o.metode_bayar,
        o.payment_status,
        o.status,
        o.sabun_qty ?? (o.sabun ? o.jumlah_mesin : 0),
        o.pelembut_qty ?? (o.pelembut ? o.jumlah_mesin : 0),
        o.harga_per_mesin
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csv = [header, ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="laporan-widi-laundry.csv"');
    return res.send(csv);
  }));

  router.get('/settings', asyncHandler(async (_req, res) => {
    const db = await store.read();
    return res.json({ status: 'success', data: withoutOwnerPin(db.settings) });
  }));

  router.put('/settings/pin', asyncHandler(async (req, res) => {
    const schema = Joi.object({
      oldPin: Joi.string().required().messages({
        'any.required': 'PIN lama wajib diisi',
        'string.empty': 'PIN lama wajib diisi'
      }),
      newPin: Joi.string().pattern(/^\d{6}$/).required().messages({
        'any.required': 'PIN baru wajib diisi',
        'string.empty': 'PIN baru wajib diisi',
        'string.pattern.base': 'PIN baru wajib 6 digit angka'
      })
    });

    const { error, value } = validate(schema, req.body || {});
    if (error) return fail(res, 400, error);

    const db = await store.read();
    const currentPin = db.settings.owner_pin || defaultOwnerPin();
    if (!checkOwnerPin(req, res, currentPin, { status: 401, message: 'PIN lama salah.' })) return;

    await store.update((next) => {
      next.settings.owner_pin = value.newPin;
      return next;
    });

    return res.json({
      status: 'success',
      data: { message: 'PIN Owner berhasil diperbarui.' }
    });
  }));

  router.post('/settings/verify-pin', asyncHandler(async (req, res) => {
    const schema = Joi.object({
      pin: Joi.string().pattern(/^\d{6}$/).required().messages({
        'any.required': 'PIN owner wajib diisi',
        'string.empty': 'PIN owner wajib diisi',
        'string.pattern.base': 'PIN owner wajib 6 digit angka'
      })
    });

    const { error, value } = validate(schema, req.body || {});
    if (error) return fail(res, 400, error);

    const db = await store.read();
    const expectedPin = db.settings.owner_pin || defaultOwnerPin();
    if (!checkOwnerPin(req, res, expectedPin)) return;

    return res.json({ status: 'success', data: { valid: true } });
  }));

  router.post('/settings/reset-pin', asyncHandler(async (req, res) => {
    const schema = Joi.object({
      email: Joi.string().trim().email().required().messages({
        'string.empty': 'Email akun Owner wajib diisi',
        'any.required': 'Email akun Owner wajib diisi',
        'string.email': 'Email akun Owner tidak valid'
      }),
      password: Joi.string().min(1).required().messages({
        'string.empty': 'Kata sandi akun Owner wajib diisi',
        'any.required': 'Kata sandi akun Owner wajib diisi'
      }),
      newPin: Joi.string().pattern(/^\d{6}$/).required().messages({
        'any.required': 'PIN baru wajib diisi',
        'string.empty': 'PIN baru wajib diisi',
        'string.pattern.base': 'PIN baru wajib 6 digit angka'
      })
    });

    const { error, value } = validate(schema, req.body || {});
    if (error) return fail(res, 400, error);

    // Reset PIN hanya boleh dari akun Owner yang login, bukan akun kasir mana pun.
    if (req.user && !isOwnerAccount(req.user)) {
      return fail(res, 403, 'Hanya akun Owner yang dapat menyetel ulang PIN.');
    }
    const sessionEmail = req.user?.email || '';
    if (sessionEmail && sessionEmail.toLowerCase() !== value.email.toLowerCase()) {
      return fail(res, 403, 'Email harus sama dengan akun Owner yang sedang login.');
    }

    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      return fail(res, 503, 'Verifikasi kata sandi memerlukan konfigurasi SUPABASE_URL dan SUPABASE_ANON_KEY.');
    }

    const authClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: authData, error: authError } = await authClient.auth.signInWithPassword({
      email: sessionEmail || value.email,
      password: value.password
    });
    if (authError || !authData?.user) {
      return fail(res, 401, 'Kata sandi akun Owner salah.');
    }

    await store.update((next) => {
      next.settings.owner_pin = value.newPin;
      return next;
    });

    return res.json({
      status: 'success',
      data: { message: 'PIN Owner berhasil disetel ulang.' }
    });
  }));

  router.post('/settings/staff', asyncHandler(async (req, res) => {
    const schema = Joi.object({
      pin: Joi.string().pattern(/^\d{6}$/).required().messages({
        'any.required': 'PIN owner wajib diisi',
        'string.empty': 'PIN owner wajib diisi',
        'string.pattern.base': 'PIN owner wajib 6 digit angka'
      }),
      name: Joi.string().trim().min(1).max(60).required().messages({
        'string.empty': 'Nama karyawan wajib diisi',
        'any.required': 'Nama karyawan wajib diisi'
      }),
      role: Joi.string().valid('Kasir', 'Petugas', 'Owner').default('Kasir')
    });

    const { error, value } = validate(schema, req.body || {});
    if (error) return fail(res, 400, error);

    const db = await store.read();
    const expectedPin = db.settings.owner_pin || defaultOwnerPin();
    if (!checkOwnerPin(req, res, expectedPin)) return;

    try {
      const staff = await insertStaff(value);
      return res.status(201).json({ status: 'success', data: staff });
    } catch (err) {
      console.error('GAGAL SIMPAN KARYAWAN:', err);
      return fail(res, 500, 'Gagal menyimpan karyawan. Coba lagi atau hubungi admin.');
    }
  }));

  router.delete('/settings/staff/:id', asyncHandler(async (req, res) => {
    const schema = Joi.object({
      pin: Joi.string().pattern(/^\d{6}$/).required().messages({
        'any.required': 'PIN owner wajib diisi',
        'string.empty': 'PIN owner wajib diisi',
        'string.pattern.base': 'PIN owner wajib 6 digit angka'
      })
    });

    const { error, value } = validate(schema, req.body || {});
    if (error) return fail(res, 400, error);

    const db = await store.read();
    const staff = db.settings.staff.find((s) => s.id === req.params.id);
    if (!staff) return fail(res, 404, 'Karyawan tidak ditemukan');

    const expectedPin = db.settings.owner_pin || defaultOwnerPin();
    if (!checkOwnerPin(req, res, expectedPin)) return;

    try {
      await store.deleteStaff(staff.id);
      return res.json({ status: 'success', data: { id: staff.id, name: staff.name } });
    } catch (err) {
      console.error('GAGAL HAPUS KARYAWAN:', err);
      return fail(res, 500, 'Gagal menghapus karyawan. Coba lagi atau hubungi admin.');
    }
  }));

  router.put('/settings/services', asyncHandler(async (req, res) => {
    const schema = Joi.object({
      pin: Joi.string().pattern(/^\d{6}$/).required().messages({
        'any.required': 'PIN owner wajib diisi',
        'string.empty': 'PIN owner wajib diisi',
        'string.pattern.base': 'PIN owner wajib 6 digit angka'
      }),
      services: Joi.array()
        .items(
          Joi.object({
            id: Joi.string().required(),
            price: Joi.number().integer().min(1000).required()
          })
        )
        .optional(),
      addons: Joi.object({
        sabun: Joi.number().integer().min(0).required(),
        pelembut: Joi.number().integer().min(0).required()
      }).optional(),
      store: Joi.object({
        name: Joi.string().trim().min(1).required(),
        shortName: Joi.string().trim().min(1).required(),
        address: Joi.string().trim().min(1).required(),
        whatsapp: Joi.string().trim().min(1).required(),
        terms: Joi.string().trim().min(1).required()
      }).optional(),
      new_staff: Joi.object({
        name: Joi.string().trim().min(1).max(60).required(),
        role: Joi.string().valid('Kasir', 'Petugas', 'Owner').default('Kasir')
      }).optional()
    });

    const { error, value } = validate(schema, req.body || {});
    if (error) return fail(res, 400, error);

    const current = await store.read();
    const expectedPin = current.settings.owner_pin || defaultOwnerPin();
    if (!checkOwnerPin(req, res, expectedPin)) return;

    let updatedSettings;
    await store.update((db) => {
      if (value.services) {
        for (const patch of value.services) {
          const target = db.settings.services.find((s) => s.id === patch.id);
          if (target) target.price = patch.price;
        }
      }
      if (value.addons) {
        db.settings.addons = { ...db.settings.addons, ...value.addons };
      }
      if (value.store) {
        db.settings.store = { ...db.settings.store, ...value.store };
      }
      updatedSettings = db.settings;
      return db;
    });

    if (value.new_staff) {
      try {
        await insertStaff(value.new_staff);
      } catch (err) {
        console.error('GAGAL SIMPAN KARYAWAN:', err);
        return fail(res, 500, 'Gagal menyimpan karyawan. Coba lagi atau hubungi admin.');
      }
      updatedSettings = (await store.read()).settings;
    }

    return res.json({ status: 'success', data: withoutOwnerPin(updatedSettings) });
  }));

  router.post('/assistant/sentiment', requireOwner, asyncHandler(async (req, res) => {
    const { error, value } = validate(Joi.object({ message: Joi.string().trim().min(1).max(500).required() }), req.body || {});
    if (error) return fail(res, 400, error);
    const prediction = await classifySentiment(value.message);
    if (!prediction) return fail(res, 503, 'Analisis sentimen belum tersedia. Coba lagi nanti.');
    await recordInference('sentiment', { intent: prediction.sentiment, confidence: prediction.confidence, source: 'sentiment_model', ai_online: true });
    return res.json({ status: 'success', data: prediction });
  }));

  router.post(['/assistant', '/assistant/ask'], asyncHandler(async (req, res) => {
    const schema = Joi.object({
      message: Joi.string().trim().min(1).max(500).required().messages({
        'string.empty': 'Pertanyaan tidak boleh kosong',
        'any.required': 'Pertanyaan wajib diisi'
      })
    });
    const { error, value } = validate(schema, req.body || {});
    if (error) return fail(res, 400, error);

    // Mode JSON untuk demo lokal tetap bisa memakai data contoh.
    const canReadReports = !req.user || String(req.user.app_metadata?.role || '').toLowerCase() === 'owner';
    const reportDenied = 'Hanya akun Owner yang dapat mengakses laporan melalui asisten.';
    const asksForReport = /\b(omzet|pendapatan|pemasukan|penjualan|rekap|laporan|keuangan|(data|nama|daftar|total|jumlah) pelanggan)\b/i.test(value.message);
    if (!canReadReports && asksForReport) return fail(res, 403, reportDenied);

    const db = await store.read();
    const storeContext = canReadReports ? buildStoreContext(db) : null;

    // AI_SERVICE_URL is the FastAPI base URL; its endpoint is POST /ask with { question, store_context }.
    const aiUrl = (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const upstream = await fetch(`${aiUrl}/ask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // ai-service menolak permintaan tanpa kunci ini bila INTERNAL_AI_KEY diset.
          'X-Internal-Key': process.env.INTERNAL_AI_KEY || ''
        },
        body: JSON.stringify({ question: value.message, store_context: storeContext }),
        signal: controller.signal
      });

      if (upstream.ok) {
        const data = await upstream.json();
        if (!canReadReports && data.intent === 'laporan_analitik') return fail(res, 403, reportDenied);
        if (data.answer) {
          const result = {
            reply: data.answer,
            intent: data.intent || 'ai',
            in_domain: data.in_domain !== false,
            confidence: data.confidence,
            source: data.source || 'tfidf',
            ai_online: true
          };
          await recordInference('intent', result);
          return res.json({
            status: 'success',
            data: result
          });
        }
      }
    } catch {
      // Fall through to deterministic local knowledge response when ai-service is down
    } finally {
      clearTimeout(timer);
    }

    const { settings } = db;
    const text = value.message.toLowerCase();
    let reply = '';
    let intent = 'fallback_info';

    if (storeContext && /omzet|pendapatan|pemasukan|penjualan|transaksi|rekap|laporan|pelanggan|keuangan|karyawan/.test(text)) {
      intent = 'rekap_data';
      const period = (label, s) =>
        `${label} ${s.orders} transaksi, omzet Rp${s.revenue.toLocaleString('id-ID')} (${s.paid_orders} lunas, ${s.unpaid_orders} belum bayar)`;
      reply = `Rekap ${settings.store.name}: ${period('hari ini', storeContext.revenue.today)}; ${period('7 hari terakhir', storeContext.revenue.last_7_days)}; ${period('bulan ini', storeContext.revenue.this_month)}. Pelanggan terdaftar ${storeContext.customers.total}, order aktif ${storeContext.operations.active_orders}, karyawan ${storeContext.operations.staff_count}.`;
    } else if (shortReplyPattern.test(text)) {
      intent = 'tanggapan';
      reply = 'Siap! Ada lagi yang bisa saya bantu seputar layanan Widi Laundry Coin Gatsu?';
    } else if (/\b(tarif|harga|biaya|koin)\b/.test(text) && /\b(cuci|kering|widi|mesin|sabun|pelembut|turunin|lipat)\b/.test(text)) {
      intent = 'harga_layanan';
      const list = settings.services.map((s) => `${s.name}: Rp${s.price.toLocaleString('id-ID')}/mesin (${s.coins_per_machine} koin)`).join('; ');
      reply = `Daftar tarif Widi Laundry Coin (maks ${settings.capacityKg} kg/mesin): ${list}. Sabun Rp${settings.addons.sabun.toLocaleString('id-ID')}/sachet, Pelembut Rp${settings.addons.pelembut.toLocaleString('id-ID')}/sachet.`;
    } else if (/jam\s+(buka|tutup|operasional)|toko\s+(buka|tutup)|buka\s+hari\s+apa/.test(text)) {
      intent = 'jam_operasional';
      reply = `Jam operasional Widi Laundry Coin Gatsu: pukul ${String(settings.hours.open).padStart(2, '0')}.00 - ${String(settings.hours.close).padStart(2, '0')}.00 WITA setiap hari (tutup pada tanggal libur khusus seperti Hari Raya Nyepi).`;
    } else if (/kapasitas\s+mesin|mesin\s+(kosong|penuh)|berapa\s+mesin|berapa\s+kg|batas\s+berat/.test(text)) {
      intent = 'ketersediaan_mesin';
      reply = `Kami memiliki ${settings.machines.washerCount} mesin cuci dan ${settings.machines.dryerCount} mesin pengering dengan kapasitas maksimal ${settings.capacityKg} kg per mesin.`;
    } else if (/\b(qris|tunai|cash|metode pembayaran|metode bayar|cara bayar)\b/.test(text)) {
      intent = 'metode_bayar';
      reply = 'Metode pembayaran yang tersedia adalah Tunai dan QRIS.';
    } else if (/batas\s+simpan|lama\s+(disimpan|penyimpanan)|batas\s+pengambilan|cucian\s+belum\s+diambil/.test(text)) {
      intent = 'batas_penyimpanan';
      reply = `Batas simpan cucian maksimal ${settings.storageLimitDays} hari sejak cucian selesai diproses.`;
    } else if (/cara\s+(pakai|menggunakan)\s+mesin|sop\s+kasir|prosedur\s+laundry|jasa\s+(turunin|lipat)|self[ -]service/.test(text)) {
      intent = 'panduan_laundry';
      reply = `Di Widi Laundry Coin, pelanggan melepas alas kaki sebelum masuk area steril, menimbang cucian (maks ${settings.capacityKg} kg/mesin), memilih layanan self service atau jasa petugas (+Rp5.000 turunin / +Rp10.000 lipat), lalu membayar di kasir sebelum menuju mesin.`;
    } else {
      intent = 'out_of_domain';
      reply = 'Maaf, asisten ini khusus membantu pertanyaan seputar layanan, tarif, jam buka, dan alur cucian di Widi Laundry Coin Gatsu.';
    }

    const fallback = {
      reply,
      intent,
      in_domain: intent !== 'out_of_domain',
      ai_online: false,
      source: 'fallback',
      note: 'Dijawab dari basis pengetahuan lokal karena layanan AI belum aktif.'
    };
    await recordInference('intent', fallback);
    return res.json({
      status: 'success',
      data: fallback
    });
  }));

  return router;
}
