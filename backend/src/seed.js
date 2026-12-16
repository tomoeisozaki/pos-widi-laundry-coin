import crypto from 'node:crypto';
import { createJsonStore } from './store/jsonStore.js';
import { calculateOrderTotals, getStatusPipeline } from './services/orderCalc.js';

const store = createJsonStore();

const sampleCustomers = [
  { id: 'PLG-0001', name: 'Sari Wulandari', phone: '081234560001', segment: 'Ibu rumah tangga', consent: true },
  { id: 'PLG-0002', name: 'Budi Santoso', phone: '081234560002', segment: 'Anak kos', consent: true },
  { id: 'PLG-0003', name: 'Rina Hapsari', phone: '081234560003', segment: 'Keluarga pasien', consent: true }
];

const now = Date.now();
const hoursAgo = (h) => new Date(now - h * 3600 * 1000).toISOString();

const seedOrdersInput = [
  {
    no_order: 'WLG-20261204-001',
    customer_id: 'PLG-0001',
    customer_name: 'Sari Wulandari',
    customer_phone: '081234560001',
    customer_segment: 'Ibu rumah tangga',
    consent: true,
    berat_kg: 9.0,
    service_name: 'Cuci + Kering + Turunin',
    sabun: true,
    pelembut: false,
    metode_bayar: 'QRIS',
    status: 'Diterima',
    hoursOffset: 0.4
  },
  {
    no_order: 'WLG-20261204-002',
    customer_id: null,
    customer_name: 'Lina Marlina',
    customer_phone: null,
    customer_segment: 'Keluarga pasien',
    consent: false,
    berat_kg: 4.5,
    service_name: 'Cuci + Kering',
    sabun: false,
    pelembut: false,
    metode_bayar: 'Tunai',
    status: 'Dicuci',
    hoursOffset: 1.0
  },
  {
    no_order: 'WLG-20261204-003',
    customer_id: 'PLG-0002',
    customer_name: 'Budi Santoso',
    customer_phone: '081234560002',
    customer_segment: 'Anak kos',
    consent: true,
    berat_kg: 6.0,
    service_name: 'Cuci + Kering + Lipat',
    sabun: true,
    pelembut: true,
    metode_bayar: 'Tunai',
    status: 'Dilipat',
    hoursOffset: 1.8
  },
  {
    no_order: 'WLG-20261204-004',
    customer_id: 'PLG-0003',
    customer_name: 'Rina Hapsari',
    customer_phone: '081234560003',
    customer_segment: 'Keluarga pasien',
    consent: true,
    berat_kg: 5.5,
    service_name: 'Cuci + Kering + Lipat',
    sabun: false,
    pelembut: false,
    metode_bayar: 'Bayar nanti',
    status: 'Siap diambil',
    hoursOffset: 3.0
  },
  {
    no_order: 'WLG-20261203-001',
    customer_id: 'PLG-0001',
    customer_name: 'Sari Wulandari',
    customer_phone: '081234560001',
    customer_segment: 'Ibu rumah tangga',
    consent: true,
    berat_kg: 7.2,
    service_name: 'Cuci + Kering + Lipat',
    sabun: true,
    pelembut: false,
    metode_bayar: 'QRIS',
    status: 'Sudah diambil',
    hoursOffset: 26
  }
];

store.update((db) => {
  db.customers = sampleCustomers.map((c) => ({ ...c, created_at: hoursAgo(48) }));
  db.orders = seedOrdersInput.map((item, idx) => {
    const svc = db.settings.services.find((s) => s.name === item.service_name);
    const calc = calculateOrderTotals({
      service: svc,
      beratKg: item.berat_kg,
      sabun: item.sabun,
      pelembut: item.pelembut,
      settings: db.settings
    });
    const createdAt = hoursAgo(item.hoursOffset);
    const pipeline = getStatusPipeline(svc.name, svc.mode);
    const stageIdx = Math.max(0, pipeline.indexOf(item.status));
    const history = pipeline.slice(0, stageIdx + 1).map((st, sIdx) => ({
      status: st,
      timestamp: new Date(new Date(createdAt).getTime() + sIdx * 20 * 60 * 1000).toISOString(),
      note: `Tahap ${st}`
    }));

    return {
      id: `seed-ord-${idx + 1}`,
      no_order: item.no_order,
      invoice_token: crypto.createHash('sha256').update(item.no_order).digest('hex').slice(0, 16),
      created_at: createdAt,
      estimated_ready_at: new Date(new Date(createdAt).getTime() + 120 * 60 * 1000).toISOString(),
      customer_id: item.customer_id,
      customer_name: item.customer_name,
      customer_phone: item.customer_phone,
      customer_segment: item.customer_segment,
      consent: item.consent,
      berat_kg: item.berat_kg,
      layanan: svc.name,
      service_id: svc.id,
      sabun: item.sabun,
      pelembut: item.pelembut,
      ...calc,
      metode_bayar: item.metode_bayar,
      payment_status: item.metode_bayar === 'Bayar nanti' ? 'Belum bayar' : 'Lunas',
      paid_at: item.metode_bayar === 'Bayar nanti' ? null : createdAt,
      status: item.status,
      status_pipeline: pipeline,
      status_history: history,
      machine_numbers: calc.jumlah_mesin === 2 ? [1, 2] : [(idx % 6) + 1],
      kasir_name: 'Dewi',
      sterile_confirmed: true
    };
  });
  return db;
});

console.log('Seed data sintetis selesai ditulis ke', store.dbPath);
