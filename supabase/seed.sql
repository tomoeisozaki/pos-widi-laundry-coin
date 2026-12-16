-- seed.sql
-- Data awal layanan laundry & pengaturan default POS Widi Laundry Coin

insert into public.settings (
  id,
  store,
  capacity_kg,
  coin_value,
  addons,
  hours,
  machines,
  storage_limit_days,
  owner_pin
) values (
  1,
  '{
    "name": "Widi Laundry Coin Gatsu",
    "shortName": "Widi Laundry",
    "address": "Jl. Gatot Subroto, Denpasar",
    "whatsapp": "0812-0000-0000",
    "terms": "Batas simpan cucian maksimal 7 hari. Komplain maksimal 1x24 jam setelah pengambilan dengan membawa struk."
  }'::jsonb,
  8,
  10000,
  '{"sabun": 2000, "pelembut": 2000}'::jsonb,
  '{"open": 7, "close": 21, "closedDates": ["2026-03-19"]}'::jsonb,
  '{"washerCount": 6, "dryerCount": 6}'::jsonb,
  7,
  '123456'
)
on conflict (id) do update set
  store = excluded.store,
  capacity_kg = excluded.capacity_kg,
  coin_value = excluded.coin_value,
  addons = excluded.addons,
  hours = excluded.hours,
  machines = excluded.machines,
  storage_limit_days = excluded.storage_limit_days;

insert into public.services (id, name, price, coins_per_machine, mode, duration_min, description) values
  ('cuci', 'Cuci', 10000, 1, 'self_service', 35, '1 koin cuci per mesin (maks 8 kg)'),
  ('kering', 'Kering', 10000, 1, 'self_service', 45, '1 koin pengering per mesin (maks 8 kg)'),
  ('cuci-kering', 'Cuci + Kering', 20000, 2, 'self_service', 80, '2 koin (cuci + kering) per mesin, self service'),
  ('cuci-kering-turunin', 'Cuci + Kering + Turunin', 25000, 2, 'jasa_petugas', 90, '2 koin + jasa petugas pindah/turunin (+Rp5.000/mesin)'),
  ('cuci-kering-lipat', 'Cuci + Kering + Lipat', 30000, 2, 'jasa_petugas', 120, '2 koin + jasa petugas cuci, kering, dan lipat rapi')
on conflict (id) do update set
  name = excluded.name,
  price = excluded.price,
  coins_per_machine = excluded.coins_per_machine,
  mode = excluded.mode,
  duration_min = excluded.duration_min,
  description = excluded.description;

insert into public.customers (id, name, phone, segment, consent) values
  ('PLG-0001', 'Sari Wulandari', '081234560001', 'Ibu rumah tangga', true),
  ('PLG-0002', 'Budi Santoso', '081234560002', 'Anak kos', true),
  ('PLG-0003', 'Rina Hapsari', '081234560003', 'Keluarga pasien', true)
on conflict (id) do nothing;
