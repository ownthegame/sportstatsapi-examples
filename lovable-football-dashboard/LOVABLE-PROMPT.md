# Lovable starter prompt: football dashboard with SportStatsAPI

Status: written for Lovable and checked against the live API on 15 Dec 2026. We have **not** run it inside Lovable yet; if Lovable generates something different, open an issue. The backend it describes is the tested code in [`supabase/`](supabase/).

Before you paste it: connect Supabase (Lovable Cloud) to the project, and have your SportStatsAPI key ready. Lovable will ask you for the secret. Do not paste the key into the chat.

Copy everything between the lines.

---

Build a small football dashboard called "Football dashboard". Use the project's default stack (React, Vite, Tailwind, shadcn/ui) and Supabase for the backend. The sports data comes from SportStatsAPI. Use only the endpoints, parameters and fields listed here; do not invent others.

## 1. Security rules (must follow)

- The SportStatsAPI key is stored only as the Supabase secret `SPORTSTATSAPI_KEY`. Ask me to add it. Never put it in frontend code, in a `VITE_` variable, in the database or in logs.
- The browser never calls api.sportstatsapi.com. It calls only our edge function `sports`.
- The edge function is NOT a generic proxy. It accepts only GET with `action` = `leagues`, `matches`, `standings` or `usage`. It never forwards a path, URL or query string from the browser.
- `league` must match `^l[0-9a-z]{1,8}$` AND be in the allow-list (below). Anything else: HTTP 400 `{ok:false,error:{code:"BAD_LEAGUE"}}`.
- `view` must be `results`, `today` or `upcoming`. The function computes the dates itself from today's UTC date. The browser never sends dates.
- CORS: `Access-Control-Allow-Origin` only for origins listed in the secret `ALLOWED_ORIGINS` (comma-separated). A request with any other `Origin` header gets 403 `ORIGIN_NOT_ALLOWED`. Answer OPTIONS preflight.
- Tables `sports_cache` and `sports_usage` have Row Level Security enabled and NO policies. Only the edge function (service role) reads and writes them.

League allow-list (code = name): `l30` Premier League, `l6t` LaLiga, `l4b` Serie A, `l3k` Bundesliga, `l3d` Ligue 1. Allow overriding with the secret `LEAGUES` in the form `l30=Premier League,l6t=LaLiga`.

## 2. SportStatsAPI (verified)

Base URL `https://api.sportstatsapi.com/api/v1`. Header `Authorization: Bearer <SPORTSTATSAPI_KEY>`. Dates are YYYY-MM-DD in UTC.

Requests the function makes (and no others):

- Today: `GET /soccer/matches?league_id={league}&date={today}&limit=100`
- Results: `GET /soccer/matches?league_id={league}&date_from={today-3}&date_to={today-1}&order=desc&limit=100`
- Upcoming: `GET /soccer/matches?league_id={league}&date_from={today+1}&date_to={today+3}&limit=100`
- Standings: `GET /soccer/leagues/{league}/standings`

Match list answer: `{ "success": true, "data": [Match], "meta": { "total", "limit", "offset" } }`. Fields of each Match we use (example values; the names are fictional):

```json
{
  "code": "mx02",
  "start_at": "2026-12-14T20:00:00Z",
  "status": "FT",
  "status_code": "final",
  "minute": null,
  "round": "Week 15",
  "venue": "Cresswell Park",
  "home_team": { "code": "t…", "name": "Cresswell", "display_name": "Cresswell", "score": 2 },
  "away_team": { "code": "t…", "name": "Ashworth", "display_name": "Ashworth", "score": 0 },
  "live_score": "only present when a Free key may not see a live score"
}
```

`status_code` is one of: scheduled, live, halftime, intermission, final, final_overtime, final_penalties, postponed, delayed, suspended, abandoned, cancelled, unknown, awaiting_result. Live = live, halftime, intermission. Settled = final, final_overtime, final_penalties, postponed, cancelled, abandoned.

Standings answer: `{ "success": true, "data": { "season": "2026/2027", "standings": { "tournament": T } } }`. T is one object, or a list of objects for leagues with groups. Each T has `team`: a list of rows like this:

```json
{ "@position": "1", "@name": "Fallowfield", "@recent_form": "WDDDD",
  "overall": { "@gp": "15", "@w": "10", "@d": "4", "@l": "1", "@gs": "25", "@ga": "12" },
  "total": { "@gd": "13", "@p": "34" },
  "description": { "@value": "Promotion - Champions League (League phase)" } }
```

All numbers are strings: convert them with Number(). Optional `@group` on a row = group name.

Error answer (any status): `{ "success": false, "error": { "code": "...", "message": "..." } }`.
- 401 `UNAUTHORIZED` ("Invalid API key"): our server key is wrong.
- 403 `PLAN_REQUIRED` or `FEATURE_NOT_IN_PLAN`: not in the account's plan. Show the message.
- 429 `RATE_LIMIT_EXCEEDED` (per minute) or `QUOTA_EXCEEDED` (per day), with a `Retry-After` header in seconds.

Usage headers on every answer (read them, case-insensitive):
`X-Quota-Limit` (requests a day, whole account), `X-Quota-Remaining`, `X-Quota-Reset` (ISO time, next 00:00 UTC), `X-RateLimit-Limit` (requests a minute), `X-RateLimit-Remaining`, `X-Data-Delay` (900 = data up to 15 minutes late). There is no separate usage endpoint: these headers are the account-wide source of truth.

## 3. Database (Supabase migration)

```sql
create table public.sports_cache (key text primary key, body jsonb not null, fetched_at timestamptz not null, expires_at timestamptz not null);
alter table public.sports_cache enable row level security;
create table public.sports_usage (day date primary key, upstream_calls int not null default 0, cache_hits int not null default 0,
  stale_served int not null default 0, upstream_errors int not null default 0, last_success_at timestamptz, quota jsonb);
alter table public.sports_usage enable row level security;
create or replace function public.sports_usage_bump(p_day date, p_upstream int, p_hits int, p_stale int, p_errors int, p_success timestamptz, p_quota jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.sports_usage as u (day, upstream_calls, cache_hits, stale_served, upstream_errors, last_success_at, quota)
  values (p_day, p_upstream, p_hits, p_stale, p_errors, p_success, p_quota)
  on conflict (day) do update set upstream_calls = u.upstream_calls + excluded.upstream_calls, cache_hits = u.cache_hits + excluded.cache_hits,
    stale_served = u.stale_served + excluded.stale_served, upstream_errors = u.upstream_errors + excluded.upstream_errors,
    last_success_at = coalesce(excluded.last_success_at, u.last_success_at), quota = coalesce(excluded.quota, u.quota);
$$;
revoke all on function public.sports_usage_bump(date, int, int, int, int, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.sports_usage_bump(date, int, int, int, int, timestamptz, jsonb) to service_role;
```

## 4. Edge function `sports` (Deno, supabase-js with SUPABASE_SERVICE_ROLE_KEY)

For `matches` and `standings`:

1. Cache key: `matches:{league}:{view}:{dates}` or `standings:{league}`.
2. If a `sports_cache` row exists and `expires_at > now`: return it, increment `cache_hits`. Do not call the API.
3. Otherwise, before calling the API, check the budget. If today's `upstream_calls >= DAILY_BUDGET` (secret, default 25), or the last saved `X-Quota-Remaining <= 3` (when its reset time is still in the future), do not call the API. Treat it as a failure with the code `APP_DAILY_BUDGET` or `ACCOUNT_QUOTA_LOW`.
4. Call the API with a 10-second timeout. Increment `upstream_calls` when the API answered, even with an error. A network failure only increments `upstream_errors`. Save the quota headers into `sports_usage.quota`.
5. On success, normalize the data (shapes below), store it with `expires_at = now + TTL`, and set `last_success_at`.
6. On failure:
   - If a cached row exists (even expired) and the error is NOT a 403: return the cached data with `meta.stale = true`, `stale_reason` (the error code), `stale_message` and the old `fetched_at`. Increment `stale_served`.
   - Otherwise return the error: 403 passes through; 429 passes through with `retry_after`; 401 becomes 502 `UPSTREAM_AUTH`; budget errors are 503; anything else is 502.
   - NEVER return made-up or empty placeholder data on an error.
7. If several requests arrive for the same expired key at the same time, make one API call (keep a map of in-flight promises).

TTL (seconds). Secret `SSA_PLAN` = `free` (default) or `paid`:
- standings: free 21600 (6 h), paid 3600
- upcoming: 21600
- results: 86400 if every match is settled, else 900
- today: no matches 21600; any live match: paid 60, free 900; all settled 21600; otherwise wait until the next kick-off: (next unsettled start_at minus now), at least 900 on free or 300 on paid, at most 21600.

Normalized shapes returned to the browser:
- Match: `{code, start_at, status, status_code, minute, round, venue, home:{name, score}, away:{name, score}, live_score_note}` (name = display_name or name; live_score_note = the API's `live_score` or null)
- Standings: `{season, rows:[{group, position, team, played, won, drawn, lost, goals_for, goals_against, goal_difference, points, form, note}]}`

Response envelope: `{ok:true, data, meta:{source:"cache"|"upstream"|"stale", fetched_at, expires_at, stale, stale_reason?, stale_message?, data_delay_seconds?}}`, or `{ok:false, error:{code, message, retry_after}}`. Always send `Cache-Control: no-store`.

`action=usage` returns `{plan, app:{upstream_calls_today, cache_hits_today, stale_served_today, upstream_errors_today, daily_budget, last_success_at}, account: <saved quota headers or null>, estimated_remaining}`. `estimated_remaining` = `account.remaining` if known, else `account.limit - upstream_calls_today`.
`action=leagues` returns the allow-list as `[{code, name}]`.

## 5. Frontend

- Call the function with fetch: `${SUPABASE_URL}/functions/v1/sports?action=...` and the headers `apikey` and `Authorization: Bearer <publishable/anon key>`.
- Header: title, short subtitle, a league select (from `action=leagues`, default l30).
- Desktop (two columns): on the left, a Matches card with tabs Today / Results / Upcoming, and below it an "API usage today" card; on the right, the Table card. Mobile: one column in this order: Matches, Usage, Table.
- Load only the open tab, so a first visit costs at most 2 API requests. Refresh data every 2 minutes while the tab is visible (the function answers from its cache).
- Match row: status or kick-off time (local time) | home | score or "vs" | away. Live: a red badge with the minute. If `live_score_note` is set: "Live score is on paid plans; the result appears at full time." Results and Upcoming are grouped by day.
- Table columns: # Team P W D L GD Pts. Show `note` as a tooltip.
- Under each card: "Updated HH:MM · from cache / fresh from API · next refresh after HH:MM" (show the weekday when it is not today). When `meta.stale`: an amber notice "Showing saved data from HH:MM. Could not refresh: {stale_message}".
- States: skeleton rows while loading; a friendly empty text ("No matches today in this league."); a red error box when there is no data. Error texts by code:
  - RATE_LIMIT_EXCEEDED: "Too many requests this minute. Try again in N s."
  - QUOTA_EXCEEDED, APP_DAILY_BUDGET, ACCOUNT_QUOTA_LOW: "Today's API allowance is used up. It resets at 00:00 UTC."
  - PLAN_REQUIRED, FEATURE_NOT_IN_PLAN: "Not included in this API plan." plus the message
  - UPSTREAM_AUTH: "The server's API key was rejected."
  - anything else: "Sports data is temporarily unavailable."
  Keep showing data that is already on screen when a refresh fails.
- Usage card, two clearly labelled groups:
  - "This app (counted in our database)": API requests X / budget, served from cache, stale copies served, last successful update.
  - "Whole API account (from the API's headers)": requests left today remaining / limit, resets at, per-minute limit. If unknown: "No API answer yet today".
  - A note that the account numbers include every app and key on the account. Re-read the usage after any other card loads.
- Footer: "Data: SportStatsAPI" linking to https://sportstatsapi.com (required on the Free plan).

---

## If Lovable gets something wrong

Paste the tested backend files from [this folder](https://github.com/ownthegame/sportstatsapi-examples/tree/main/lovable-football-dashboard/supabase) instead of describing them: `supabase/functions/sports/handler.ts`, `store.ts`, `index.ts` and the migration. Then ask Lovable to "use these files unchanged and build only the frontend described in section 5".
