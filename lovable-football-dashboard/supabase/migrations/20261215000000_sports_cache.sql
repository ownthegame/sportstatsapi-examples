-- Cache and usage counters for the `sports` edge function.
-- Row Level Security is on and there are no policies: the browser (anon key)
-- cannot read or write these tables; only the edge function (service role) can.

create table if not exists public.sports_cache (
  key        text primary key,          -- e.g. matches:l30:today:2026-12-15
  body       jsonb not null,            -- the normalized answer we serve
  fetched_at timestamptz not null,      -- when the API answered
  expires_at timestamptz not null       -- fetched_at + TTL for this kind of data
);
alter table public.sports_cache enable row level security;

create table if not exists public.sports_usage (
  day             date primary key,     -- UTC day, like the API's daily quota
  upstream_calls  integer not null default 0,  -- calls this app made to the API
  cache_hits      integer not null default 0,  -- answers served from sports_cache
  stale_served    integer not null default 0,  -- expired copies served because the API failed
  upstream_errors integer not null default 0,
  last_success_at timestamptz,
  quota           jsonb                 -- last X-Quota-* / X-RateLimit-* headers (whole account)
);
alter table public.sports_usage enable row level security;

-- One atomic upsert per event, so parallel requests do not lose counts.
create or replace function public.sports_usage_bump(
  p_day date, p_upstream int, p_hits int, p_stale int, p_errors int,
  p_success timestamptz, p_quota jsonb
) returns void language sql security definer set search_path = public as $$
  insert into public.sports_usage as u (day, upstream_calls, cache_hits, stale_served, upstream_errors, last_success_at, quota)
  values (p_day, p_upstream, p_hits, p_stale, p_errors, p_success, p_quota)
  on conflict (day) do update set
    upstream_calls  = u.upstream_calls + excluded.upstream_calls,
    cache_hits      = u.cache_hits + excluded.cache_hits,
    stale_served    = u.stale_served + excluded.stale_served,
    upstream_errors = u.upstream_errors + excluded.upstream_errors,
    last_success_at = coalesce(excluded.last_success_at, u.last_success_at),
    quota           = coalesce(excluded.quota, u.quota);
$$;
revoke all on function public.sports_usage_bump(date, int, int, int, int, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.sports_usage_bump(date, int, int, int, int, timestamptz, jsonb) to service_role;

-- Old cache rows (yesterday's date keys) are never read again; keep a week for debugging.
-- Optional: schedule with pg_cron:  delete from public.sports_cache where fetched_at < now() - interval '7 days';
