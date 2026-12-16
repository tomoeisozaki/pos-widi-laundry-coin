-- 001_initial_schema.sql
-- Skema awal database POS Widi Laundry Coin untuk Supabase (PostgreSQL + RLS)

create extension if not exists "pgcrypto";

-- 1. Profiles / Staff (terhubung ke auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  staff_code text unique,
  name text not null,
  role text not null default 'Kasir',
  created_at timestamptz not null default now()
);

-- 2. Settings (singleton row id = 1)
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  store jsonb not null,
  capacity_kg int not null default 8,
  coin_value int not null default 10000,
  addons jsonb not null default '{"sabun": 2000, "pelembut": 2000}'::jsonb,
  hours jsonb not null default '{"open": 7, "close": 21, "closedDates": []}'::jsonb,
  machines jsonb not null default '{"washerCount": 6, "dryerCount": 6}'::jsonb,
  storage_limit_days int not null default 7,
  updated_at timestamptz not null default now()
);

-- 3. Services (daftar layanan laundry)
create table if not exists public.services (
  id text primary key,
  name text not null,
  price int not null,
  coins_per_machine int not null,
  mode text not null check (mode in ('self_service', 'jasa_petugas')),
  duration_min int not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Customers (pelanggan)
create table if not exists public.customers (
  id text primary key,
  name text not null,
  phone text,
  segment text,
  consent boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. Orders (transaksi laundry)
create table if not exists public.orders (
  id text primary key,
  no_order text unique not null,
  invoice_token text unique not null,
  created_at timestamptz not null default now(),
  estimated_ready_at timestamptz,
  customer_id text references public.customers(id) on delete set null,
  customer_name text not null,
  customer_phone text,
  customer_segment text,
  consent boolean not null default false,
  berat_kg numeric(6, 2) not null,
  layanan text not null,
  service_id text references public.services(id) on delete restrict,
  sabun boolean not null default false,
  pelembut boolean not null default false,
  jumlah_mesin int not null,
  jumlah_koin int not null,
  harga_per_mesin int not null,
  biaya_layanan int not null,
  biaya_sabun int not null default 0,
  biaya_pelembut int not null default 0,
  biaya_tambahan int not null default 0,
  total int not null,
  tipe_layanan text not null,
  metode_bayar text not null,
  payment_status text not null,
  paid_at timestamptz,
  status text not null,
  status_pipeline jsonb not null default '[]'::jsonb,
  status_history jsonb not null default '[]'::jsonb,
  machine_numbers jsonb not null default '[]'::jsonb,
  kasir_name text,
  sterile_confirmed boolean not null default false,
  created_by uuid references auth.users(id) on delete set null
);

-- 6. Order Items (rincian item per order)
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  service_id text references public.services(id) on delete restrict,
  item_name text not null,
  quantity int not null default 1,
  unit_price int not null,
  subtotal int not null,
  created_at timestamptz not null default now()
);

-- Indexes untuk performa query
create index if not exists idx_customers_phone on public.customers(phone);
create index if not exists idx_orders_no_order on public.orders(no_order);
create index if not exists idx_orders_invoice_token on public.orders(invoice_token);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_created_at on public.orders(created_at desc);
create index if not exists idx_orders_customer_id on public.orders(customer_id);
create index if not exists idx_order_items_order_id on public.order_items(order_id);

-- Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.services enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Kebijakan RLS: hanya user terautentikasi yang dapat mengakses/mengubah data operasional
create policy "Authenticated users can read profiles"
  on public.profiles for select to authenticated using (true);

create policy "Users can update own profile"
  on public.profiles for update to authenticated using (auth.uid() = id);

create policy "Authenticated users full access to settings"
  on public.settings for all to authenticated using (true) with check (true);

create policy "Authenticated users full access to services"
  on public.services for all to authenticated using (true) with check (true);

create policy "Authenticated users full access to customers"
  on public.customers for all to authenticated using (true) with check (true);

create policy "Authenticated users full access to orders"
  on public.orders for all to authenticated using (true) with check (true);

create policy "Authenticated users full access to order_items"
  on public.order_items for all to authenticated using (true) with check (true);
