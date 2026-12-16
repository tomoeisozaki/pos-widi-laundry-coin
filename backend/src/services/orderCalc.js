import { BUSINESS_DEFAULTS } from '../config/defaults.js';

export function calculateOrderTotals({ service, beratKg, sabun = false, pelembut = false, settings }) {
  const capacityKg = settings?.capacityKg || BUSINESS_DEFAULTS.capacityKg;
  const addonRates = settings?.addons || BUSINESS_DEFAULTS.addons;

  const jumlahMesin = Math.ceil(Number(beratKg) / capacityKg);
  const jumlahKoin = service.coins_per_machine * jumlahMesin;
  const hargaPerMesin = Number(service.price);
  const biayaLayanan = hargaPerMesin * jumlahMesin;
  const biayaSabun = sabun ? Number(addonRates.sabun) * jumlahMesin : 0;
  const biayaPelembut = pelembut ? Number(addonRates.pelembut) * jumlahMesin : 0;
  const biayaTambahan = biayaSabun + biayaPelembut;
  const total = biayaLayanan + biayaTambahan;

  return {
    jumlah_mesin: jumlahMesin,
    jumlah_koin: jumlahKoin,
    harga_per_mesin: hargaPerMesin,
    biaya_layanan: biayaLayanan,
    biaya_sabun: biayaSabun,
    biaya_pelembut: biayaPelembut,
    biaya_tambahan: biayaTambahan,
    total,
    tipe_layanan: service.mode
  };
}

export function getStatusPipeline(serviceName, mode) {
  if (mode === 'self_service') {
    if (serviceName === 'Cuci') return ['Diterima', 'Dicuci', 'Sudah diambil'];
    if (serviceName === 'Kering') return ['Diterima', 'Dikeringkan', 'Sudah diambil'];
    return ['Diterima', 'Dicuci', 'Dikeringkan', 'Sudah diambil'];
  }
  if (serviceName === 'Cuci + Kering + Lipat') {
    return ['Diterima', 'Dicuci', 'Dikeringkan', 'Dilipat', 'Siap diambil', 'Sudah diambil'];
  }
  return ['Diterima', 'Dicuci', 'Dikeringkan', 'Siap diambil', 'Sudah diambil'];
}

export function sanitizePublicInvoice(order) {
  if (!order) return null;
  // Strip contact phone from public invoice per API contract & privacy rule (T04)
  return {
    id: order.id,
    no_order: order.no_order,
    invoice_token: order.invoice_token,
    created_at: order.created_at,
    estimated_ready_at: order.estimated_ready_at,
    customer_name: order.customer_name,
    customer_segment: order.customer_segment,
    berat_kg: order.berat_kg,
    jumlah_mesin: order.jumlah_mesin,
    jumlah_koin: order.jumlah_koin,
    layanan: order.layanan,
    tipe_layanan: order.tipe_layanan,
    harga_per_mesin: order.harga_per_mesin,
    sabun: order.sabun,
    pelembut: order.pelembut,
    biaya_layanan: order.biaya_layanan,
    biaya_sabun: order.biaya_sabun,
    biaya_pelembut: order.biaya_pelembut,
    biaya_tambahan: order.biaya_tambahan,
    total: order.total,
    metode_bayar: order.metode_bayar,
    payment_status: order.payment_status,
    paid_at: order.paid_at,
    status: order.status,
    status_pipeline: order.status_pipeline,
    status_history: order.status_history,
    kasir_name: order.kasir_name,
    machine_numbers: order.machine_numbers,
    flowchart_steps: order.tipe_layanan === 'self_service'
      ? [
          'Lepas alas kaki sebelum masuk area steril mesin',
          `Menuju mesin kosong nomor ${order.machine_numbers.join(', ')}`,
          'Baca langkah penggunaan yang tertera pada mesin',
          `Masukkan ${order.jumlah_koin} koin sesuai layanan (${order.layanan})`,
          'Selesai setelah siklus mesin berakhir'
        ]
      : [
          'Serahkan cucian ke petugas (cucian boleh ditinggal)',
          'Estimasi pengerjaan sekitar 2 jam sesuai antrean mesin',
          'Petugas mencuci, mengeringkan, dan memproses hingga selesai',
          'Ambil cucian dengan menunjukkan nota ini atau tunggu kabar petugas'
        ]
  };
}
