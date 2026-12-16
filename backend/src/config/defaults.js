export const OWNER_PIN_FALLBACK = '123456';

// PIN default hanya dipakai saat owner_pin belum pernah tersimpan.
export function defaultOwnerPin() {
  const fromEnv = process.env.OWNER_PIN;
  return fromEnv && /^\d{6}$/.test(fromEnv) ? fromEnv : OWNER_PIN_FALLBACK;
}

export const BUSINESS_DEFAULTS = {
  store: {
    name: 'Widi Laundry Coin Gatsu',
    shortName: 'Widi Laundry',
    address: 'Jl. Gatot Subroto, Denpasar',
    whatsapp: '0812-0000-0000',
    terms: 'Batas simpan cucian maksimal 7 hari. Komplain maksimal 1x24 jam setelah pengambilan dengan membawa struk.'
  },
  capacityKg: 8,
  coinValue: 10000,
  addons: {
    sabun: 2000,
    pelembut: 2000
  },
  hours: {
    open: 7,
    close: 21,
    closedDates: ['2026-03-19']
  },
  machines: {
    washerCount: 6,
    dryerCount: 6
  },
  storageLimitDays: 7,
  paymentMethods: ['Tunai', 'QRIS'],
  segments: ['Keluarga pasien', 'Ibu rumah tangga', 'Anak kos'],
  statusFlow: ['Diterima', 'Dicuci', 'Dikeringkan', 'Dilipat', 'Siap diambil', 'Sudah diambil'],
  services: [
    {
      id: 'cuci',
      name: 'Cuci',
      price: 10000,
      coins_per_machine: 1,
      mode: 'self_service',
      duration_min: 35,
      description: '1 koin cuci per mesin (maks 8 kg)'
    },
    {
      id: 'kering',
      name: 'Kering',
      price: 10000,
      coins_per_machine: 1,
      mode: 'self_service',
      duration_min: 45,
      description: '1 koin pengering per mesin (maks 8 kg)'
    },
    {
      id: 'cuci-kering',
      name: 'Cuci + Kering',
      price: 20000,
      coins_per_machine: 2,
      mode: 'self_service',
      duration_min: 80,
      description: '2 koin (cuci + kering) per mesin, self service'
    },
    {
      id: 'cuci-kering-turunin',
      name: 'Cuci + Kering + Turunin',
      price: 25000,
      coins_per_machine: 2,
      mode: 'jasa_petugas',
      duration_min: 90,
      description: '2 koin + jasa petugas pindah/turunin (+Rp5.000/mesin)'
    },
    {
      id: 'cuci-kering-lipat',
      name: 'Cuci + Kering + Lipat',
      price: 30000,
      coins_per_machine: 2,
      mode: 'jasa_petugas',
      duration_min: 120,
      description: '2 koin + jasa petugas cuci, kering, dan lipat rapi'
    }
  ],
  staff: [
    { id: 'STF-01', name: 'Dewi', role: 'Kasir' }
  ]
};
