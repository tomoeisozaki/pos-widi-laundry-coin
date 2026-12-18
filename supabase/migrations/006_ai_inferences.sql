create table if not exists public.ai_inferences (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  task text not null check (task in ('intent', 'sentiment')),
  intent text not null,
  confidence double precision check (confidence between 0 and 1),
  in_domain boolean,
  source text not null,
  ai_online boolean not null
);

alter table public.ai_inferences enable row level security;
revoke all on public.ai_inferences from anon, authenticated;
grant select, insert on public.ai_inferences to service_role;
