-- Agon signup emails (Paulo 2026-12-22): an alert to Paulo and a short confirmation to the person.
-- Each new enrollment gets a one-time ticket. The database posts the ticket to the mail script
-- (integrations/agon-mail), and the script trades it for the few fields it needs. A ticket works
-- once, for one hour, so there is no shared secret and nobody else can make the script send mail.
-- After running, set the script address:  update public.agon_mail_config set url = '<the /exec URL>';
-- Pause all signup emails:                update public.agon_mail_config set url = '';
-- Safe to run twice.

create extension if not exists pg_net;

create table if not exists public.agon_mail_config (
  id  boolean primary key default true check (id),
  url text not null default ''
);
insert into public.agon_mail_config (id) values (true) on conflict do nothing;

create table if not exists public.agon_mail_outbox (
  token         uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.agon_enrollments (id) on delete cascade,
  created_at    timestamptz not null default now(),
  claimed_at    timestamptz,
  confirmed     boolean not null default false
);
create index if not exists agon_mail_outbox_claimed_idx on public.agon_mail_outbox (claimed_at);
create index if not exists agon_mail_outbox_enrollment_idx on public.agon_mail_outbox (enrollment_id);

alter table public.agon_mail_config enable row level security;
alter table public.agon_mail_outbox enable row level security;
revoke all on public.agon_mail_config, public.agon_mail_outbox from anon, authenticated;
grant all on public.agon_mail_config, public.agon_mail_outbox to service_role;

create or replace function public.agon_mail_queue() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_token uuid;
begin
  select url into v_url from public.agon_mail_config where id;
  if coalesce(v_url, '') = '' then return new; end if;
  insert into public.agon_mail_outbox (enrollment_id) values (new.id) returning token into v_token;
  perform net.http_post(url := v_url, body := jsonb_build_object('token', v_token), timeout_milliseconds := 15000);
  return new;
exception when others then
  return new; -- a mail problem must never lose a signup
end $$;
revoke all on function public.agon_mail_queue() from public, anon, authenticated;

drop trigger if exists agon_mail_queue on public.agon_enrollments;
create trigger agon_mail_queue after insert on public.agon_enrollments
  for each row execute function public.agon_mail_queue();

-- One confirmation per address per day and 40 per hour overall, so the form can't flood anyone.
create or replace function public.agon_mail_claim(p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  r public.agon_enrollments;
  v_confirm boolean;
begin
  update public.agon_mail_outbox set claimed_at = now()
    where token = p_token and claimed_at is null and created_at > now() - interval '1 hour'
    returning enrollment_id into v_id;
  if v_id is null then return null; end if;
  select * into r from public.agon_enrollments where id = v_id;

  v_confirm := not exists (
      select 1 from public.agon_mail_outbox o join public.agon_enrollments e on e.id = o.enrollment_id
      where o.confirmed and o.claimed_at > now() - interval '1 day' and lower(e.contact_email) = lower(r.contact_email))
    and (select count(*) from public.agon_mail_outbox
         where confirmed and claimed_at > now() - interval '1 hour') < 40;
  update public.agon_mail_outbox set confirmed = v_confirm where token = p_token;

  return jsonb_build_object('kind', r.kind, 'display_name', r.display_name, 'city', r.city,
    'headline', r.headline, 'contact_email', r.contact_email, 'files', jsonb_array_length(r.files), 'confirm', v_confirm);
end $$;
revoke all on function public.agon_mail_claim(uuid) from public, authenticated;
grant execute on function public.agon_mail_claim(uuid) to anon;
