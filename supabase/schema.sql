-- Portfolio backend: visit log, contact messages and the owner-only admin view.
-- Run this whole file once in Supabase: SQL Editor → New query → paste → Run.
-- It is safe to run again; it only creates what is missing and replaces the functions.
--
-- Security model
--  * Visitors (the public "anon" key) can only call the three functions below.
--    They cannot read, change or delete any row.
--  * Only a signed-in user whose email is listed in public.admins can read the data.
--  * The visitor's IP address is taken by the server from the request, never from the
--    browser, and is not stored when the browser sends Global Privacy Control or Do Not Track.

create extension if not exists pgcrypto;

create table if not exists public.admins (
  email text primary key
);

create table if not exists public.visits (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  ip text,
  country text,
  city text,
  region text,
  org text,
  referrer text,
  landing text,
  pages text[] not null default '{}',
  device text,
  browser text,
  os text,
  screen text,
  lang text,
  tz text,
  user_agent text
);
create index if not exists visits_started_at on public.visits (started_at desc);
create index if not exists visits_ip on public.visits (ip, started_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  email text not null,
  body text not null,
  ip text,
  read boolean not null default false
);
create index if not exists messages_created_at on public.messages (created_at desc);

alter table public.admins enable row level security;
alter table public.visits enable row level security;
alter table public.messages enable row level security;

-- nobody but the owner sees anything; the public key has no table access at all
revoke all on public.admins, public.visits, public.messages from anon;
-- the signed-in owner reads and tidies the data (row level security still applies)
grant select on public.admins to authenticated;
grant select, update, delete on public.visits, public.messages to authenticated;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where lower(email) = lower(auth.jwt() ->> 'email'));
$$;

drop policy if exists owner_read_admins on public.admins;
create policy owner_read_admins on public.admins for select to authenticated using (public.is_owner());

drop policy if exists owner_visits on public.visits;
create policy owner_visits on public.visits for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists owner_messages on public.messages;
create policy owner_messages on public.messages for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- the caller's IP, as seen by Supabase's edge (first entry of X-Forwarded-For)
create or replace function public.request_ip() returns text
language sql stable as $$
  select nullif(trim(split_part(coalesce(
    current_setting('request.headers', true)::json ->> 'x-forwarded-for',
    current_setting('request.headers', true)::json ->> 'x-real-ip', ''), ',', 1)), '');
$$;

-- a new visit (one per browser tab session); returns its id, or null when rate-limited
create or replace function public.log_visit(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_ip text := public.request_ip();
  v_id uuid;
begin
  if v_ip is not null and (select count(*) from public.visits where ip = v_ip and started_at > now() - interval '1 minute') >= 20 then
    return null;
  end if;
  insert into public.visits (ip, country, referrer, landing, pages, device, browser, os, screen, lang, tz, user_agent)
  values (
    case when coalesce((p ->> 'private')::boolean, false) then null else v_ip end,
    nullif(current_setting('request.headers', true)::json ->> 'cf-ipcountry', ''),
    left(p ->> 'referrer', 500), left(p ->> 'path', 300), array[left(coalesce(p ->> 'path', '/'), 300)],
    left(p ->> 'device', 40), left(p ->> 'browser', 60), left(p ->> 'os', 60), left(p ->> 'screen', 20),
    left(p ->> 'lang', 20), left(p ->> 'tz', 60), left(p ->> 'ua', 400)
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- a page view inside an existing visit, and a heartbeat that keeps time-on-site current
create or replace function public.log_page(v uuid, path text) returns void
language sql security definer set search_path = public as $$
  update public.visits
     set pages = case when cardinality(pages) < 60 then array_append(pages, left(path, 300)) else pages end,
         last_seen = now()
   where id = v and started_at > now() - interval '12 hours';
$$;

create or replace function public.touch_visit(v uuid) returns void
language sql security definer set search_path = public as $$
  update public.visits set last_seen = now() where id = v and started_at > now() - interval '12 hours';
$$;

-- the contact form; at most 3 messages per IP per hour
create or replace function public.send_message(p_name text, p_email text, p_body text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_ip text := public.request_ip();
begin
  if length(trim(coalesce(p_name, ''))) = 0 or p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(trim(coalesce(p_body, ''))) < 2 then
    return false;
  end if;
  if v_ip is not null and (select count(*) from public.messages where ip = v_ip and created_at > now() - interval '1 hour') >= 3 then
    return false;
  end if;
  insert into public.messages (name, email, body, ip) values (left(trim(p_name), 120), left(trim(p_email), 200), left(trim(p_body), 4000), v_ip);
  return true;
end;
$$;

revoke all on function public.log_visit(jsonb), public.log_page(uuid, text), public.touch_visit(uuid), public.send_message(text, text, text) from public;
grant execute on function public.log_visit(jsonb), public.log_page(uuid, text), public.touch_visit(uuid), public.send_message(text, text, text) to anon, authenticated;
revoke all on function public.request_ip() from public, anon;
grant execute on function public.is_owner() to authenticated;

-- keep visit records for 12 months, as the privacy page promises (runs daily at 03:00 UTC)
create extension if not exists pg_cron;
select cron.schedule('prune-old-visits', '0 3 * * *', $$delete from public.visits where started_at < now() - interval '12 months'$$);
