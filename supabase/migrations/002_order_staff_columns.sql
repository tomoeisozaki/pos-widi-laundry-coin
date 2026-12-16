-- 002_order_staff_columns.sql
-- Identitas kasir/staf pada order, dikirim API /orders dan dicetak di struk 58 mm.
alter table public.orders add column if not exists staff_id text;
alter table public.orders add column if not exists staff_code text;
