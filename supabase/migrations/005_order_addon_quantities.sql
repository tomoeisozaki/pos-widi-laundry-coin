alter table public.orders
  add column if not exists sabun_qty integer check (sabun_qty >= 0),
  add column if not exists pelembut_qty integer check (pelembut_qty >= 0);
