-- "Does this page match your experience?" on Adyton pages (Paulo 2026-12-23). NOT RUN YET: the feature is off
-- until after the first store release. Anonymous by shape: a page, an answer from -2 (false) to 2 (very true)
-- and the day. No account, address, device or exact time. Safe to run twice.
create table if not exists public.adyton_resonance (
  id    bigint generated always as identity primary key,
  page  text not null check (page ~ '^[a-z0-9-]{1,60}$'),
  value smallint not null check (value between -2 and 2),
  day   date not null default current_date
);
create index if not exists adyton_resonance_page_idx on public.adyton_resonance (page);
alter table public.adyton_resonance enable row level security;
revoke all on public.adyton_resonance from anon, authenticated;
grant all on public.adyton_resonance to service_role;
