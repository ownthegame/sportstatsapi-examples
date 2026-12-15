// The `sports` edge function's logic, free of Supabase so it can be tested
// with a fake clock, a fake upstream and an in-memory store.
//
// Rules this file enforces:
// - Only fixed actions (leagues, matches, standings, usage). No path or URL
//   from the browser ever reaches the upstream API: this is not a proxy.
// - The league must be on LEAGUES; dates are computed here from `view`,
//   never taken from the browser, so they always stay inside the plan's window.
// - Cache first. Upstream is called only when the cached copy expired.
// - If upstream fails, the last good copy is served with stale=true and its
//   timestamp. Nothing is ever invented.
// - Daily budget: the function stops calling upstream before the account's
//   daily allowance runs out (local counter and the API's X-Quota-Remaining).

export type Plan = "free" | "paid";
export type View = "results" | "today" | "upcoming";

export interface Config {
  apiKey: string;
  plan: Plan; // "free": 15 min TTL for today, no 60 s live refresh
  leagues: Record<string, string>; // allowed league code -> display name
  allowedOrigins: string[]; // CORS: the app's own origin(s)
  windowDays: number; // results/upcoming span; Free from 1 Jan 2027: 3
  dailyBudget: number; // max upstream calls a day from this app
  quotaReserve: number; // stop when X-Quota-Remaining <= this
  baseUrl: string;
  pageLimit: number; // matches per request (1-100); 20 on a pay-per-call key: priced per page of up to 20
}

export interface CacheRow {
  key: string;
  body: unknown;
  fetched_at: string;
  expires_at: string;
}

export interface Quota {
  limit: number | null; // X-Quota-Limit: requests a day for the whole account
  remaining: number | null; // X-Quota-Remaining
  reset: string | null; // X-Quota-Reset (next 00:00 UTC)
  rate_limit: number | null; // X-RateLimit-Limit (requests a minute)
  rate_remaining: number | null; // X-RateLimit-Remaining
  seen_at: string;
}

export interface UsageRow {
  day: string;
  upstream_calls: number;
  cache_hits: number;
  stale_served: number;
  upstream_errors: number;
  last_success_at: string | null;
  quota: Quota | null;
}

export interface Store {
  get(key: string): Promise<CacheRow | null>;
  put(key: string, body: unknown, fetchedAt: Date, ttlSeconds: number): Promise<void>;
  bump(day: string, d: { upstream?: number; hits?: number; stale?: number; errors?: number; success?: Date; quota?: Quota }): Promise<void>;
  usage(day: string): Promise<UsageRow | null>;
}

export interface Deps {
  config: Config;
  store: Store;
  fetch: typeof fetch;
  now: () => Date;
}

const LEAGUE_CODE = /^l[0-9a-z]{1,8}$/;
const VIEWS: View[] = ["results", "today", "upcoming"];
const SETTLED = /^(final|final_overtime|final_penalties|postponed|cancelled|abandoned)$/;
const LIVE = /^(live|halftime|intermission)$/;

// ---------- small helpers ----------

const day = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400_000);
const num = (v: string | null) => (v === null || v === "" || isNaN(Number(v)) ? null : Number(v));

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public retryAfter?: number) {
    super(message);
  }
}

// ---------- TTLs: how long each kind of data stays fresh ----------

// Minimal match shape the frontend gets (see normalizeMatch).
export interface Match {
  code: string | null;
  start_at: string;
  status: string;
  status_code: string;
  minute: number | string | null;
  round: string | null;
  venue: string | null;
  home: { name: string; score: number | null };
  away: { name: string; score: number | null };
  live_score_note: string | null; // Free from 1 Jan 2027: score hidden while in play
}

export function ttlSeconds(kind: "standings" | View, plan: Plan, matches: Match[] = [], now = new Date()): number {
  const H = 3600, M = 60;
  if (kind === "standings") return plan === "paid" ? 1 * H : 6 * H;
  if (kind === "upcoming") return 6 * H; // kick-off times rarely move
  if (kind === "results") return matches.every((m) => SETTLED.test(m.status_code)) ? 24 * H : 15 * M; // late result still pending
  // today
  if (matches.length === 0) return 6 * H;
  if (matches.some((m) => LIVE.test(m.status_code))) return plan === "paid" ? 60 : 15 * M; // Free data is 15 min late anyway
  if (matches.every((m) => SETTLED.test(m.status_code))) return 6 * H;
  // Nothing live yet: nothing changes before the next kick-off, so wait for it (at least 5 / 15 min).
  const next = Math.min(...matches.filter((m) => !SETTLED.test(m.status_code)).map((m) => new Date(m.start_at).getTime()));
  const floor = plan === "paid" ? 5 * M : 15 * M;
  return Math.min(Math.max(Math.round((next - now.getTime()) / 1000), floor), 6 * H);
}

// ---------- normalizing the upstream JSON ----------

// deno-lint-ignore no-explicit-any
type Any = any;

export function normalizeMatch(m: Any): Match {
  return {
    code: m.code ?? null,
    start_at: m.start_at,
    status: m.status ?? "",
    status_code: m.status_code ?? "unknown",
    minute: m.minute ?? null,
    round: m.round ?? null,
    venue: m.venue ?? null,
    home: { name: m.home_team?.display_name ?? m.home_team?.name ?? "?", score: m.home_team?.score ?? null },
    away: { name: m.away_team?.display_name ?? m.away_team?.name ?? "?", score: m.away_team?.score ?? null },
    live_score_note: m.live_score ?? null,
  };
}

export interface StandingRow {
  group: string | null;
  position: number;
  team: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goals_for: number;
  goals_against: number;
  goal_difference: number;
  points: number;
  form: string | null;
  note: string | null;
}

const list = <T>(v: T | T[] | undefined | null): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);

export function normalizeStandings(data: Any): { season: string | null; rows: StandingRow[] } {
  const rows: StandingRow[] = [];
  // Soccer tables come as standings.tournament (one object, or a list for groups).
  for (const t of list(data?.standings?.tournament)) {
    for (const r of list<Any>(t?.team)) {
      rows.push({
        group: r["@group"] ?? (list(data.standings.tournament).length > 1 ? t["@name"] ?? null : null),
        position: Number(r["@position"]),
        team: r["@name"],
        played: Number(r.overall?.["@gp"] ?? 0),
        won: Number(r.overall?.["@w"] ?? 0),
        drawn: Number(r.overall?.["@d"] ?? 0),
        lost: Number(r.overall?.["@l"] ?? 0),
        goals_for: Number(r.overall?.["@gs"] ?? 0),
        goals_against: Number(r.overall?.["@ga"] ?? 0),
        goal_difference: Number(r.total?.["@gd"] ?? 0),
        points: Number(r.total?.["@p"] ?? 0),
        form: r["@recent_form"] ?? null,
        note: r.description?.["@value"] ?? null,
      });
    }
  }
  return { season: data?.season ?? null, rows };
}

// ---------- upstream ----------

function readQuota(h: Headers, at: Date): Quota {
  return {
    limit: num(h.get("x-quota-limit")),
    remaining: num(h.get("x-quota-remaining")),
    reset: h.get("x-quota-reset"),
    rate_limit: num(h.get("x-ratelimit-limit")),
    rate_remaining: num(h.get("x-ratelimit-remaining")),
    seen_at: at.toISOString(),
  };
}

export async function callUpstream(deps: Deps, path: string, params: Record<string, string>) {
  const { config, store } = deps;
  const today = day(deps.now());
  const u = await store.usage(today);
  if ((u?.upstream_calls ?? 0) >= config.dailyBudget) {
    throw new ApiError(503, "APP_DAILY_BUDGET", `This app's daily budget of ${config.dailyBudget} API calls is used up.`);
  }
  const q = u?.quota;
  if (q?.remaining != null && q.reset && new Date(q.reset) > deps.now() && q.remaining <= config.quotaReserve) {
    throw new ApiError(503, "ACCOUNT_QUOTA_LOW", `Only ${q.remaining} requests left on the API account today; saving them.`);
  }

  const url = `${config.baseUrl}${path}?${new URLSearchParams(params)}`;
  let res: Response;
  try {
    res = await deps.fetch(url, {
      headers: { Authorization: `Bearer ${config.apiKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) {
    await store.bump(today, { errors: 1 }); // never reached the API: costs no allowance
    throw new ApiError(502, "UPSTREAM_UNREACHABLE", `Sports API not reachable: ${(e as Error).name}`);
  }
  const quota = readQuota(res.headers, deps.now());
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.success === false) {
    await store.bump(today, { upstream: 1, errors: 1, quota: quota.limit != null ? quota : undefined });
    const code = body?.error?.code ?? `HTTP_${res.status}`;
    const message = body?.error?.message ?? `Sports API answered ${res.status}`;
    const retry = num(res.headers.get("retry-after")) ?? undefined;
    if (res.status === 401) throw new ApiError(502, "UPSTREAM_AUTH", "The server's API key was rejected (401). Check the SPORTSTATSAPI_KEY secret.");
    if (res.status === 403) throw new ApiError(403, code, message); // PLAN_REQUIRED / FEATURE_NOT_IN_PLAN: not in this plan
    if (res.status === 429) throw new ApiError(429, code, message, retry); // RATE_LIMIT_EXCEEDED / QUOTA_EXCEEDED
    throw new ApiError(502, code, message);
  }
  await store.bump(today, { upstream: 1, success: deps.now(), quota });
  return { body, delay: num(res.headers.get("x-data-delay")) };
}

// ---------- cache-first fetch with stale fallback ----------

const inflight = new Map<string, Promise<Any>>(); // one upstream call per key at a time (per instance)

async function cached(deps: Deps, key: string, load: () => Promise<{ data: unknown; ttl: number; delay: number | null }>) {
  const { store } = deps;
  const today = day(deps.now());
  const row = await store.get(key);
  if (row && new Date(row.expires_at) > deps.now()) {
    await store.bump(today, { hits: 1 });
    return { data: row.body, meta: { source: "cache", fetched_at: row.fetched_at, expires_at: row.expires_at, stale: false } };
  }
  try {
    let p = inflight.get(key);
    if (!p) {
      p = load().finally(() => inflight.delete(key));
      inflight.set(key, p);
    }
    const { data, ttl, delay } = await p;
    const fetched = deps.now();
    await store.put(key, data, fetched, ttl);
    return {
      data,
      meta: {
        source: "upstream",
        fetched_at: fetched.toISOString(),
        expires_at: new Date(fetched.getTime() + ttl * 1000).toISOString(),
        stale: false,
        data_delay_seconds: delay, // X-Data-Delay: 900 on Free and Basic (up to 15 min late)
      },
    };
  } catch (e) {
    if (row && e instanceof ApiError && e.status !== 403) {
      await store.bump(today, { stale: 1 });
      return {
        data: row.body,
        meta: { source: "stale", fetched_at: row.fetched_at, expires_at: row.expires_at, stale: true, stale_reason: e.code, stale_message: e.message },
      };
    }
    throw e;
  }
}

// ---------- actions ----------

function league(config: Config, v: string | null): string {
  if (!v || !LEAGUE_CODE.test(v) || !(v in config.leagues)) throw new ApiError(400, "BAD_LEAGUE", "Unknown or not allowed league.");
  return v;
}

function matchParams(config: Config, view: View, now: Date): Record<string, string> {
  const t = now; // UTC days
  if (view === "today") return { date: day(t) };
  if (view === "results") return { date_from: day(addDays(t, -config.windowDays)), date_to: day(addDays(t, -1)), order: "desc" };
  return { date_from: day(addDays(t, 1)), date_to: day(addDays(t, config.windowDays)) };
}

async function act(deps: Deps, url: URL) {
  const { config } = deps;
  const action = url.searchParams.get("action");
  if (action === "leagues") {
    return { data: Object.entries(config.leagues).map(([code, name]) => ({ code, name })), meta: { source: "config" } };
  }
  if (action === "matches") {
    const lg = league(config, url.searchParams.get("league"));
    const view = url.searchParams.get("view") as View;
    if (!VIEWS.includes(view)) throw new ApiError(400, "BAD_VIEW", "view must be results, today or upcoming.");
    const params: Record<string, string> = { league_id: lg, limit: String(config.pageLimit), ...matchParams(config, view, deps.now()) };
    const key = `matches:${lg}:${view}:${params.date ?? params.date_from + ".." + params.date_to}`;
    return await cached(deps, key, async () => {
      const { body, delay } = await callUpstream(deps, "/soccer/matches", params);
      const matches = (body.data ?? []).map(normalizeMatch);
      return { data: matches, ttl: ttlSeconds(view, config.plan, matches, deps.now()), delay };
    });
  }
  if (action === "standings") {
    const lg = league(config, url.searchParams.get("league"));
    return await cached(deps, `standings:${lg}`, async () => {
      const { body, delay } = await callUpstream(deps, `/soccer/leagues/${lg}/standings`, {});
      return { data: normalizeStandings(body.data), ttl: ttlSeconds("standings", config.plan), delay };
    });
  }
  if (action === "usage") {
    const u = await deps.store.usage(day(deps.now()));
    const q = u?.quota ?? null;
    return {
      data: {
        plan: config.plan,
        app: {
          // counted by this app only, in its own database
          upstream_calls_today: u?.upstream_calls ?? 0,
          cache_hits_today: u?.cache_hits ?? 0,
          stale_served_today: u?.stale_served ?? 0,
          upstream_errors_today: u?.upstream_errors ?? 0,
          daily_budget: config.dailyBudget,
          last_success_at: u?.last_success_at ?? null,
        },
        // copied from the API's own headers on the last upstream answer: whole account, every app and key
        account: q,
        // a guess for when no header was seen today: limit minus this app's calls (other apps on the key are not counted)
        estimated_remaining: q?.remaining ?? (q?.limit != null ? Math.max(q.limit - (u?.upstream_calls ?? 0), 0) : null),
      },
      meta: { source: "local" },
    };
  }
  throw new ApiError(400, "BAD_ACTION", "action must be leagues, matches, standings or usage.");
}

// ---------- HTTP wrapper ----------

export function createHandler(deps: Deps) {
  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get("origin");
    const allowed = origin !== null && deps.config.allowedOrigins.includes(origin);
    const cors: Record<string, string> = {
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      Vary: "Origin",
      ...(allowed ? { "Access-Control-Allow-Origin": origin! } : {}),
    };
    const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, ...extra, "Content-Type": "application/json", "Cache-Control": "no-store" } });

    if (req.method === "OPTIONS") return new Response(null, { status: allowed ? 204 : 403, headers: cors });
    // A browser on another site sends its own Origin: refuse it. (Scripts send none; the allow-list,
    // cache and daily budget still bound what they can make this function spend.)
    if (origin !== null && !allowed) return json(403, { ok: false, error: { code: "ORIGIN_NOT_ALLOWED", message: "This origin may not use this function." } });
    if (req.method !== "GET") return json(405, { ok: false, error: { code: "METHOD", message: "GET only." } });

    try {
      const out = await act(deps, new URL(req.url));
      return json(200, { ok: true, ...out });
    } catch (e) {
      if (e instanceof ApiError) {
        return json(e.status, { ok: false, error: { code: e.code, message: e.message, retry_after: e.retryAfter ?? null } },
          e.retryAfter ? { "Retry-After": String(e.retryAfter) } : {});
      }
      console.error(e);
      return json(500, { ok: false, error: { code: "INTERNAL", message: "Unexpected error." } });
    }
  };
}

export function configFromEnv(get: (k: string) => string | undefined): Config {
  const apiKey = get("SPORTSTATSAPI_KEY");
  if (!apiKey) throw new Error("SPORTSTATSAPI_KEY secret is not set");
  const plan: Plan = get("SSA_PLAN") === "paid" ? "paid" : "free";
  const leagues: Record<string, string> = {};
  // LEAGUES="l30=Premier League,l6t=LaLiga"
  for (const part of (get("LEAGUES") ?? "l30=Premier League,l6t=LaLiga,l4b=Serie A,l3k=Bundesliga,l3d=Ligue 1").split(",")) {
    const [code, name] = part.split("=").map((s) => s.trim());
    if (LEAGUE_CODE.test(code)) leagues[code] = name || code;
  }
  const windowDays = Math.min(Math.max(Number(get("WINDOW_DAYS") ?? 3), 1), plan === "free" ? 3 : 14);
  return {
    apiKey,
    plan,
    leagues,
    allowedOrigins: (get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    windowDays,
    dailyBudget: Number(get("DAILY_BUDGET") ?? (plan === "free" ? 25 : 400)),
    quotaReserve: Number(get("QUOTA_RESERVE") ?? 3),
    baseUrl: get("SSA_BASE_URL") ?? "https://api.sportstatsapi.com/api/v1",
    pageLimit: Math.min(Math.max(Number(get("PAGE_LIMIT") ?? 100), 1), 100),
  };
}
