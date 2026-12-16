-- 004_schema_sync.sql
-- Menyelaraskan kolom yang dipakai backend pada tabel yang sudah ada.
-- Aman dijalankan berulang. Jalankan di Supabase SQL Editor bila muncul error
-- "Could not find the '...' column of '...' in the schema cache".

alter table public.settings add column if not exists owner_pin text;

alter table public.orders add column if not exists staff_id text;
alter table public.orders add column if not exists staff_code text;

-- Tabel customers versi lama mungkin belum punya kolom berikut.
alter table public.customers add column if not exists name text;
alter table public.customers add column if not exists phone text;
alter table public.customers add column if not exists segment text;
alter table public.customers add column if not exists consent boolean not null default false;
alter table public.customers add column if not exists created_at timestamptz not null default now();

-- PostgREST menyimpan cache skema; paksa muat ulang setelah ALTER.
notify pgrst, 'reload schema';
