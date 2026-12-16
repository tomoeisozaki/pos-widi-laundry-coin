-- 003_owner_pin.sql
-- PIN Owner 6 karakter disimpan permanen di baris settings (id = 1).
-- Null berarti backend memakai default: OWNER_PIN dari env bila 6 karakter, selain itu '123456'.

alter table public.settings
  add column if not exists owner_pin text;
