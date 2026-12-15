# Lovable football dashboard: a sports API without leaking your key or using up your allowance

A small football dashboard built the way Lovable builds apps: React + Vite + Tailwind in the browser, a Supabase Edge Function (Deno) as the backend, Supabase Postgres as the cache. It shows today's matches, results of the last 3 days, fixtures of the next 3 days, the league table and an API usage panel. The data comes from [SportStatsAPI](https://sportstatsapi.com/)'s Free plan, and it keeps working after the Free plan changes on 1 January 2027.

The pattern works with any data API that has a key and a daily limit:

1. **The key stays on the server.** The browser calls your own backend function, never the API.
2. **The function is not a proxy.** It does a few fixed jobs with checked inputs.
3. **Cache first, with a different TTL for each kind of data.** Visitors read the cache. Only an expired entry costs an API request.
4. **Fail honestly.** If the API fails, show the last good copy and its time. If there is no copy, show an error. Never show an invented score.
5. **Watch the allowance.** Count your own requests, and read the provider's quota headers for the whole account.

> **Status:** the backend was tested locally against the live API on 15 December 2026 (offline tests plus a real-API check). The Lovable steps have **not** been verified inside Lovable yet. If Lovable generates something different from what is described here, please open an issue.
>
> Disclosure: SportStatsAPI publishes this example.

![Dashboard on desktop: Premier League results and table](screens/desktop-1440-results.png)

More screenshots: [mobile](screens/mobile-390-results.png), [Bundesliga fixtures](screens/desktop-1440-bundesliga-upcoming.png).

## Files

```
LOVABLE-PROMPT.md                     the starter prompt to paste into Lovable
supabase/functions/sports/index.ts    entry point (Deno.serve, Supabase client)
supabase/functions/sports/handler.ts  all the logic: actions, validation, TTLs, cache, fallback, usage
supabase/functions/sports/store.ts    cache + counters in Supabase Postgres (and in memory for tests)
supabase/migrations/..._sports_cache.sql   tables sports_cache, sports_usage (RLS on, no policies)
src/api.ts, src/App.tsx               the React page; calls only the function
dev/serve-local.ts                    runs the function locally without Supabase
tests/handler_test.ts                 offline tests (replay recorded answers; names in tests/fixtures are fictional)
tests/live_check.ts                   about 7 real API requests: success, cache, stale, 401, 403
```

## What you need

- A Lovable project with Supabase connected (Lovable Cloud or your own Supabase project).
- A free SportStatsAPI key: [sign up](https://account.sportstatsapi.com/signup), confirm the email, and copy the key (`sk_live_...`). It is shown once.

## Step 1: know your plan's limits before you design

These limits decide how often you can afford to refresh. These are the Free plan numbers on 15 Dec 2026, from the [pricing page](https://sportstatsapi.com/pricing/) and the API's own headers:

| | Free until 31 Dec 2026 | Free from 1 Jan 2027 | Basic | Pay per call (card credits) |
|---|---|---|---|---|
| Requests a day | 100 for the whole account | 30 | 500 | no daily plan; you pay per call |
| Per minute | 5 (header `X-RateLimit-Limit: 5`) | not announced; read `X-RateLimit-Limit` | read `X-RateLimit-Limit` | read `X-RateLimit-Limit` |
| Match dates | current season | 3 days back to 3 days ahead | current season | as priced |
| Live scores | up to 15 min late | none (the score is hidden until full time) | up to 15 min late | $0.016 one live match, $0.026 scoped list of up to 20 |
| Price | $0 (non-commercial, with credit link) | $0 | $19 a month until 31 Dec (kept while subscribed), $29 for new subscribers from 1 Jan | prepaid, e.g. fixtures/results list of up to 20: $0.012, a table: $0.016 |

Paid sport plans (One sport, All sports) add past seasons, line-ups and box scores and much higher limits. See the pricing page for current prices.

**Design consequence:** after 1 January a Free app has 30 requests a day. A dashboard that calls the API on every page view runs out within minutes. That is why this app caches, and why it only ever asks for today ±3 days (this still works on Free after 1 January).

## Step 2: find the endpoints and the real response shapes

Do not let the AI builder guess API routes. Look at a real answer first. The league codes come from a keyless endpoint:

```bash
curl -s https://api.sportstatsapi.com/api/v1/coverage/soccer/england--premier-league
# {"success":true,"data":{"sport":"soccer","code":"l30","name":"Premier League",...,"standings":true,...}}
```

Codes used here: Premier League `l30`, LaLiga `l6t`, Serie A `l4b`, Bundesliga `l3k`, Ligue 1 `l3d`.

These are the four requests the app makes (with `Authorization: Bearer <key>`):

```
GET /api/v1/soccer/matches?league_id=l30&date=2026-12-15&limit=100                                   today
GET /api/v1/soccer/matches?league_id=l30&date_from=2026-12-12&date_to=2026-12-14&order=desc&limit=100  results
GET /api/v1/soccer/matches?league_id=l30&date_from=2026-12-16&date_to=2026-12-18&limit=100            upcoming
GET /api/v1/soccer/leagues/l30/standings                                                             table
```

A match from the results request (shortened; team and venue names and codes here are fictional, the structure is the real one):

```json
{
  "code": "mx01", "start_at": "2026-12-12T15:00:00Z", "status": "FT", "status_code": "final",
  "round": "Week 15", "venue": "Northbridge Park",
  "home_team": { "code": "tx02", "name": "Kingsford", "display_name": "Kingsford", "score": 0 },
  "away_team": { "code": "tx01", "name": "Northbridge", "display_name": "Northbridge", "score": 2 },
  "periods": [ { "period": "1", "label": "1st half", "home": 0, "away": 2 },
               { "period": "FT", "label": "Full time", "home": 0, "away": 2, "cumulative": true } ]
}
```

A table row (fictional team name; all numbers are strings):

```json
{ "@position": "1", "@name": "Fallowfield", "@recent_form": "WDDDD",
  "overall": { "@gp": "15", "@w": "10", "@d": "4", "@l": "1", "@gs": "25", "@ga": "12" },
  "total": { "@gd": "13", "@p": "34" },
  "description": { "@value": "Promotion - Champions League (League phase)" } }
```

The response headers you get on every answer:

```
X-Quota-Limit: 100                       requests a day, whole account
X-Quota-Remaining: 96
X-Quota-Reset: 2026-12-16T00:00:00Z
X-Ratelimit-Limit: 5                     requests a minute
X-Ratelimit-Remaining: 5
X-Data-Delay: 900                        Free: data up to 15 minutes old
```

Errors all have one shape, `{"success":false,"error":{"code":"...","message":"..."}}`:

```
401 {"success":false,"error":{"code":"UNAUTHORIZED","message":"Invalid API key"}}
403 PLAN_REQUIRED  "Past seasons (the current season starts on 2026-08-21): not in the Free plan (...)"
429 RATE_LIMIT_EXCEEDED (per minute) or QUOTA_EXCEEDED (per day), with Retry-After in seconds
```

There is no separate "my usage" endpoint for API keys. The `X-Quota-*` headers are the account's authoritative numbers.

## Step 3: paste the starter prompt into Lovable

Open [LOVABLE-PROMPT.md](LOVABLE-PROMPT.md) and paste the whole prompt into a new Lovable project with Supabase connected. It spells out the endpoints, fields, security rules, cache, TTLs, error codes and layout, so Lovable does not have to invent anything.

When Lovable asks for the secret, add `SPORTSTATSAPI_KEY` in the secrets form. **Never paste the key into the chat.** Also add `ALLOWED_ORIGINS` with your app's URL(s), comma-separated (the preview URL and the published `*.lovable.app` URL).

*(Unverified in Lovable: the exact secret form, the migration approval and the function deploy flow. If the generated function differs from the spec, paste the tested files from this folder; see the end of the prompt.)*

## Step 4: the backend, explained

The full tested code is in [supabase/functions/sports/handler.ts](supabase/functions/sports/handler.ts). These are the parts that matter.

**Entry point**: the key comes from the secret, and the database client uses the service role, which only exists on the server:

```ts
import { createClient } from "npm:@supabase/supabase-js@2";
import { configFromEnv, createHandler } from "./handler.ts";
import { supabaseStore } from "./store.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
Deno.serve(createHandler({ config: configFromEnv((k) => Deno.env.get(k)), store: supabaseStore(db), fetch, now: () => new Date() }));
```

**No open proxy**: the function knows a short list of actions and leagues, and it computes the dates itself. A request like `?action=proxy&url=...` or `league=l30/../keys` is answered with 400 before anything is sent upstream:

```ts
const LEAGUE_CODE = /^l[0-9a-z]{1,8}$/;
if (!v || !LEAGUE_CODE.test(v) || !(v in config.leagues)) throw new ApiError(400, "BAD_LEAGUE", "Unknown or not allowed league.");
...
if (view === "today") return { date: day(now) };
if (view === "results") return { date_from: day(addDays(now, -config.windowDays)), date_to: day(addDays(now, -1)), order: "desc" };
return { date_from: day(addDays(now, 1)), date_to: day(addDays(now, config.windowDays)) };
```

Because of the allow-list and the cache, the number of API requests per day has a fixed ceiling, however much traffic hits the function: 5 leagues × 4 cached views, each refreshed at most once per TTL. The daily budget sets a second, lower ceiling. CORS (`ALLOWED_ORIGINS`) stops other websites from using your function from their visitors' browsers. Supabase's JWT check (`verify_jwt`, on by default) requires the project's public anon key. Neither is a secret, so the real protection is the allow-list, the cache and the budget.

**Cache table** (Row Level Security on, no policies: only the function can read it):

```sql
create table public.sports_cache (key text primary key, body jsonb not null, fetched_at timestamptz not null, expires_at timestamptz not null);
alter table public.sports_cache enable row level security;
```

**Different TTLs for different data:**

| Data | Free | Paid | Why |
|---|---|---|---|
| Standings | 6 h | 1 h | changes only when a match ends |
| Upcoming fixtures | 6 h | 6 h | kick-off times rarely move |
| Results (all final) | 24 h | 24 h | a final score does not change |
| Results with a match still awaiting a result | 15 min | 15 min | a late result is coming |
| Today, nothing started yet | until the next kick-off (min 15 min) | until the next kick-off (min 5 min) | nothing changes before kick-off |
| Today, a match is live | 15 min | 60 s | Free data is up to 15 min late anyway; from 1 Jan Free has no live scores |
| Today, all finished / no matches | 6 h | 6 h | |

```ts
if (kind === "standings") return plan === "paid" ? 1 * H : 6 * H;
if (kind === "upcoming") return 6 * H;
if (kind === "results") return matches.every((m) => SETTLED.test(m.status_code)) ? 24 * H : 15 * M;
if (matches.length === 0) return 6 * H;
if (matches.some((m) => LIVE.test(m.status_code))) return plan === "paid" ? 60 : 15 * M;
if (matches.every((m) => SETTLED.test(m.status_code))) return 6 * H;
const next = Math.min(...matches.filter((m) => !SETTLED.test(m.status_code)).map((m) => new Date(m.start_at).getTime()));
return Math.min(Math.max(Math.round((next - now.getTime()) / 1000), plan === "paid" ? 5 * M : 15 * M), 6 * H);
```

**Cache first, stale fallback, never invent:**

```ts
const row = await store.get(key);
if (row && new Date(row.expires_at) > now) return fromCache(row);        // no API request
try {
  const fresh = await load();                                              // one API request
  await store.put(key, fresh.data, now, fresh.ttl);
  return fresh;
} catch (e) {
  if (row && e.status !== 403) return { data: row.body, meta: { stale: true, fetched_at: row.fetched_at, stale_reason: e.code } };
  throw e;                                                                 // no copy: an error, not empty data
}
```

A 403 (not in your plan) is never hidden behind an old copy, because it will not go away by waiting.

**Budget guard**: before each API request the function checks two things. Has this app used its `DAILY_BUDGET` (default 25 on Free)? Did the last `X-Quota-Remaining` header drop to `QUOTA_RESERVE` (default 3)? If either is true, it serves the cached copy instead. A network failure that never reached the API does not count against the budget.

## Step 5: the usage panel (local and authoritative numbers)

![Usage panel and stale fallback](screens/desktop-1440-stale-fallback.png)

The panel shows two different things, and labels them:

- **This app (counted in our database)**: the API requests this app made today, the answers served from cache, the stale copies served, and the last successful update. These come from the `sports_usage` table, which the function updates with one atomic SQL upsert per event.
- **Whole API account (from the API's headers)**: `X-Quota-Remaining` / `X-Quota-Limit` and the reset time, copied from the last API answer. These numbers include every other app or script that uses the same account, so they can drop faster than this app's own counter. During our test, one request from us moved the account from 96 to 94, because another script was using the same key at the same moment.

Before the first API answer of the day there is no header yet. The panel then shows "unknown", or an estimate (the limit minus this app's own count), labelled as an estimate.

## Step 6: error and stale states

| Situation | What the visitor sees |
|---|---|
| API slow or down, cached copy exists | the copy, with "Showing saved data from 09:11. Could not refresh: ..." |
| API down, no copy (first visit) | "Sports data is temporarily unavailable." No scores. |
| 429 per-minute limit | "Too many requests this minute. Try again in N s." (Retry-After) |
| Daily allowance used (API 429 QUOTA_EXCEEDED, or our budget) | "Today's API allowance is used up. It resets at 00:00 UTC." (stale copy if there is one) |
| 403 PLAN_REQUIRED / FEATURE_NOT_IN_PLAN | "Not included in this API plan." plus the API's message |
| Server key wrong (API 401) | "The server's API key was rejected." The function answers 502, because it is the site's fault, not the visitor's. |

![No cached copy: an error, not empty scores](screens/desktop-1440-error-no-cache.png)

## Step 7: how much does it cost in requests?

Measured against the live API (15 Dec 2026, Free key):

| Scenario | API requests |
|---|---|
| First visit (Today tab + table) | 2 |
| Opening all three tabs + table | 4 |
| Reloading the page while the cache is fresh | **0** |
| Local test session: 21 function answers for 2 leagues | 6 API requests, 15 cache hits |

Simulated over 24 hours with one visitor every 5 minutes (288 page views, each loading all four views). The simulation used a fake clock and replayed the real Premier League answers:

| Day | Without cache | Free settings | Paid settings |
|---|---|---|---|
| No Premier League match (15 Dec) | 1,152 | **13** | — |
| Match day (13 Dec kick-off times, status by clock) | 1,152 | 39 → capped at 25 by the budget, then stale copies | 107 |

So on Free after 1 January (30 a day), one league fits on a normal day. On a busy match day the budget guard keeps you inside the limit, and visitors see data that is up to a few hours old, clearly labelled. Each extra league adds about the same again. If you need live updates every minute on match days, that is when a paid plan makes sense.

## Free, Basic, pay per call, or a subscription?

- **Free** (this tutorial): fixtures, results, tables, today ±3 days from 1 January, no live scores from 1 January, 30 requests a day, non-commercial, with the credit link. Keep `SSA_PLAN=free`.
- **Live scores**: on a paid key, set `SSA_PLAN=paid`. The "today" view then refreshes every 60 seconds while a match is live. On Basic, live data is up to 15 minutes late. Raise `DAILY_BUDGET` to fit the plan (Basic has 500 a day).
- **Pay per call with card credits** is a way to try an occasional premium request (for example one past-season table) without a subscription. You buy prepaid credits in your account. There is no automatic top-up and credits do not expire. Each call is charged at the published price, and errors are not charged. Use the prepaid key as `SPORTSTATSAPI_KEY` and set `PAGE_LIMIT=20`, because lists are priced per page of up to 20 records. The `X-PAYG-Max-Charge` header shows the most a call can cost. *(We did not test a prepaid key in this tutorial.)*

## Troubleshooting

| Symptom | Fix |
|---|---|
| Every card says "The server's API key was rejected" | `SPORTSTATSAPI_KEY` secret missing or wrong; set it again and redeploy the function. |
| Browser console: CORS error / 403 ORIGIN_NOT_ALLOWED | Add the exact page origin (scheme + host, no path) to `ALLOWED_ORIGINS`, e.g. both the preview and the published URL. |
| 401 from `/functions/v1/sports` itself (not from the API) | The request is missing Supabase's anon/publishable key, or `verify_jwt` rejects the new publishable key format. Send `apikey` and `Authorization: Bearer <anon key>`, or set `verify_jwt = false` for this function. The function's own checks still apply. *(unverified on Lovable Cloud)* |
| "Today's API allowance is used up" before noon | Lower the refresh, cut leagues, or raise `DAILY_BUDGET` if your plan allows it. Check the account panel: another app may share the key. |
| Results tab empty in January on Free | Free only sees 3 days back. Keep `WINDOW_DAYS=3`. |
| "Not included in this API plan" | That request needs a paid plan (e.g. a past season). Waiting does not help. |
| Live match without a score after 1 Jan on Free | Expected: Free v4 hides live scores; the result appears at full time. |
| Error `relation "sports_cache" does not exist` | The migration did not run; apply it (`supabase db push`, or approve it in Lovable). |

## Run it locally (no Supabase needed)

You need Node 20+ and Deno 2.

```bash
# 1. the function, with an in-memory cache
export SPORTSTATSAPI_KEY=sk_live_your_key      # free key: https://account.sportstatsapi.com/signup
ALLOWED_ORIGINS=http://localhost:5173 deno run --allow-net --allow-env dev/serve-local.ts

# 2. the page (second terminal)
npm install
VITE_SUPABASE_URL=http://localhost:8787 npm run dev     # open http://localhost:5173
```

Tests: `deno test --allow-read tests/handler_test.ts` (offline). The real-API check uses about 7 requests from your daily allowance: `deno run --allow-net --allow-env --allow-write tests/live_check.ts`.

## Deploy to Supabase (this is what Lovable does for you)

```bash
supabase link --project-ref your-project-ref
supabase db push                                         # creates sports_cache, sports_usage
supabase secrets set SPORTSTATSAPI_KEY=sk_live_your_key ALLOWED_ORIGINS=https://your-app.lovable.app
supabase functions deploy sports
```

Frontend environment variables: see `.env.example`. Only `VITE_SUPABASE_URL` and the Supabase publishable/anon key go to the browser. Never give the SportStatsAPI key a `VITE_` prefix.

## Function settings (Supabase secrets)

| Name | Default | Meaning |
|---|---|---|
| `SPORTSTATSAPI_KEY` | required | your API key, server side only |
| `ALLOWED_ORIGINS` | none | comma-separated origins allowed to call it (your app's URL) |
| `SSA_PLAN` | `free` | `paid` turns on 60-second refreshes while a match is live |
| `LEAGUES` | 5 top leagues | `l30=Premier League,l6t=LaLiga,...` (codes: `GET /api/v1/coverage/soccer/{country--league}`, no key) |
| `WINDOW_DAYS` | `3` | days of results and fixtures (Free from 1 Jan 2027: at most 3) |
| `DAILY_BUDGET` | `25` free / `400` paid | the most API requests this app makes in a UTC day |
| `QUOTA_RESERVE` | `3` | stop when the account has this many requests left |
| `PAGE_LIMIT` | `100` | matches per request; use `20` with a pay-per-call key (priced per page of up to 20) |

## What was tested

- Edge function logic: 14 offline tests that replay recorded API answers, plus a real-API run. They cover success, cache hit, cold vs warm page load, stale fallback when the API is unreachable, 401 with a wrong key, 403 PLAN_REQUIRED, 429 handling (from a recorded answer, without flooding the API), the daily budget, the quota reserve and the CORS refusal.
- The SQL migration, on PostgreSQL 17: the atomic counter works, the `service_role` can run it, and `anon` is refused.
- Frontend: built with Vite. A search of the built JavaScript finds no API key and no `api.sportstatsapi.com` URL. Screenshots come from a local run, with a local stand-in for Supabase that runs the same handler and an in-memory cache.
- **Not tested yet**: anything inside Lovable or a hosted Supabase project (the Supabase client calls in `store.ts`, secrets, deploy, `verify_jwt`), a paid or prepaid key, and a real 429 (we did not flood the API to trigger one).

Known limitations: the cache key includes the date, so the "today" stale fallback does not carry over midnight UTC. Several cold function instances can each make one request for the same key, and the budget check is read-then-call, so parallel requests can go over the budget by a few calls. CORS and the anon key do not stop scripts; the allow-list, the cache and the budget limit abuse. Days are UTC everywhere (the quota resets at 00:00 UTC); times are shown in the visitor's local time.

## Licence

Code: MIT. The data is used under the SportStatsAPI [terms](https://sportstatsapi.com/legal/terms/) (see [DATA-NOTICE.md](../DATA-NOTICE.md)). The Free plan is for non-commercial use and needs the visible "Data: SportStatsAPI" credit link, which the page footer has. The test fixtures keep the real answer structure, with fictional team, player and venue names and codes.

[Data: SportStatsAPI](https://sportstatsapi.com/)
