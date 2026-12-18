-- 007_customer_reviews.sql
-- Menyimpan ulasan pelanggan dari halaman invoice publik, sentimen model AI, dan balasan Owner.

create table if not exists public.customer_reviews (
  id text primary key,
  order_id text references public.orders(id) on delete set null,
  no_order text not null,
  invoice_token text not null unique,
  customer_name text not null,
  layanan text not null,
  review_text text not null,
  sentiment text check (sentiment in ('positif', 'negatif')),
  confidence double precision check (confidence between 0 and 1),
  owner_reply text,
  replied_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_customer_reviews_created_at on public.customer_reviews(created_at desc);

alter table public.customer_reviews enable row level security;
revoke all on public.customer_reviews from anon, authenticated;
grant select, insert, update on public.customer_reviews to service_role;
