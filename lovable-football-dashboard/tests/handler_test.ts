// Offline tests of the edge function logic: fake clock, fake upstream that
// replays SportStatsAPI answers recorded 2026-12-15 (tests/fixtures; team, player and venue names and codes replaced with fictional ones, structure unchanged).
// Run: deno test --allow-read tests/handler_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1";
import { createHandler, type Config, ttlSeconds, normalizeStandings, type Match } from "../supabase/functions/sports/handler.ts";
import { memoryStore } from "../supabase/functions/sports/store.ts";

const PL_MATCHES = JSON.parse(await Deno.readTextFile(new URL("./fixtures/pl-matches-2026-12-12..18.json", import.meta.url)));
const PL_TABLE = JSON.parse(await Deno.readTextFile(new URL("./fixtures/pl-standings-2026-12-15.json", import.meta.url)));
const ORIGIN = "http://localhost:5173";
const QUOTA = { "X-Quota-Limit": "100", "X-Quota-Remaining": "90", "X-Quota-Reset": "2026-12-16T00:00:00Z", "X-RateLimit-Limit": "5", "X-RateLimit-Remaining": "4", "X-Data-Delay": "900" };

const config = (over: Partial<Config> = {}): Config => ({
  apiKey: "test-key-not-real",
  plan: "free",
  leagues: { l30: "Premier League" },
  allowedOrigins: [ORIGIN],
  windowDays: 3,
  dailyBudget: 25,
  quotaReserve: 3,
  baseUrl: "https://api.example.test/api/v1",
  pageLimit: 100,
  ...over,
});

// A fake upstream. `reply` decides the answer for each URL; calls are recorded.
function setup(reply: (u: URL) => Response | Promise<Response>, over: Partial<Config> = {}, start = "2026-12-15T09:00:00Z") {
  const calls: URL[] = [];
  let now = new Date(start);
  const store = memoryStore();
  const h = createHandler({
    config: config(over),
    store,
    now: () => now,
    fetch: ((input: string | URL) => {
      const u = new URL(String(input));
      calls.push(u);
      return Promise.resolve(reply(u));
    }) as typeof fetch,
  });
  const get = async (q: string, origin: string | null = ORIGIN) => {
    const res = await h(new Request(`http://fn.local/sports?${q}`, { headers: origin ? { Origin: origin } : {} }));
    return { res, body: await res.json() };
  };
  return { get, calls, store, tick: (sec: number) => (now = new Date(now.getTime() + sec * 1000)) };
}

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: QUOTA });
const realReply = (u: URL) => {
  if (u.pathname.endsWith("/standings")) return ok(PL_TABLE);
  const from = u.searchParams.get("date") ?? u.searchParams.get("date_from")!;
  const to = u.searchParams.get("date") ?? u.searchParams.get("date_to")!;
  const data = PL_MATCHES.data.filter((m: Match & { start_date: string }) => m.start_date >= from && m.start_date <= to);
  return ok({ ...PL_MATCHES, data: u.searchParams.get("order") === "desc" ? data.toReversed() : data });
};

Deno.test("results: one upstream call, then served from cache; the key and dates are set by the server", async () => {
  const t = setup(realReply);
  const a = await t.get("action=matches&league=l30&view=results");
  assertEquals(a.res.status, 200);
  assertEquals(a.body.meta.source, "upstream");
  assertEquals(a.body.data.length, 10); // the real PL results of 12-14 Dec 2026
  assertEquals(a.body.data[0].home.name, "Cresswell"); // order=desc: latest first
  assertEquals(t.calls[0].searchParams.get("date_from"), "2026-12-12");
  assertEquals(t.calls[0].searchParams.get("date_to"), "2026-12-14");
  assertEquals(a.res.headers.get("access-control-allow-origin"), ORIGIN);
  assert(!JSON.stringify(a.body).includes("test-key-not-real"));
  // all final -> 24 h
  assertEquals((new Date(a.body.meta.expires_at).getTime() - new Date(a.body.meta.fetched_at).getTime()) / 1000, 86400);
  const b = await t.get("action=matches&league=l30&view=results");
  assertEquals(b.body.meta.source, "cache");
  assertEquals(t.calls.length, 1);
});

Deno.test("standings are normalized from the real table", async () => {
  const t = setup(realReply);
  const a = await t.get("action=standings&league=l30");
  assertEquals(a.body.data.rows.length, 20);
  assertEquals(a.body.data.rows[0], {
    group: null, position: 1, team: "Fallowfield", played: 15, won: 10, drawn: 4, lost: 1,
    goals_for: 25, goals_against: 12, goal_difference: 13, points: 34, form: "WDDDD",
    note: "Promotion - Champions League (League phase)",
  });
  assertEquals(normalizeStandings(null).rows.length, 0);
});

Deno.test("input validation: unknown league, injected path, bad view or action never reach the API", async () => {
  const t = setup(realReply);
  for (const q of ["action=matches&league=l999&view=today", "action=standings&league=l30%2F..%2Fkeys", "action=matches&league=l30&view=lineups", "action=proxy&url=https://x", ""]) {
    const r = await t.get(q);
    assertEquals(r.res.status, 400, q);
  }
  assertEquals(t.calls.length, 0);
});

Deno.test("CORS: another site's browser is refused", async () => {
  const t = setup(realReply);
  const r = await t.get("action=standings&league=l30", "https://evil.example");
  assertEquals(r.res.status, 403);
  assertEquals(r.body.error.code, "ORIGIN_NOT_ALLOWED");
  assertEquals(t.calls.length, 0);
});

Deno.test("401 from the API (bad server key) is reported, not shown as empty data", async () => {
  const t = setup(() => new Response(JSON.stringify({ success: false, error: { code: "UNAUTHORIZED", message: "Invalid API key" } }), { status: 401 }));
  const r = await t.get("action=standings&league=l30");
  assertEquals(r.res.status, 502);
  assertEquals(r.body.error.code, "UPSTREAM_AUTH");
});

Deno.test("403 PLAN_REQUIRED is passed through and never replaced by a stale copy", async () => {
  let refuse = false;
  const t = setup((u) => refuse ? new Response(JSON.stringify({ success: false, error: { code: "PLAN_REQUIRED", message: "Past seasons: not in the Free plan." } }), { status: 403 }) : realReply(u));
  await t.get("action=standings&league=l30");
  t.tick(7 * 3600);
  refuse = true;
  const r = await t.get("action=standings&league=l30");
  assertEquals(r.res.status, 403);
  assertEquals(r.body.error.code, "PLAN_REQUIRED");
});

Deno.test("429: Retry-After is passed on; with a cached copy the stale copy is served with its timestamp", async () => {
  let limited = false;
  const t = setup((u) => limited
    ? new Response(JSON.stringify({ success: false, error: { code: "RATE_LIMIT_EXCEEDED", message: "Rate limit exceeded" } }), { status: 429, headers: { "Retry-After": "12" } })
    : realReply(u));
  limited = true;
  const cold = await t.get("action=standings&league=l30");
  assertEquals(cold.res.status, 429);
  assertEquals(cold.body.error.retry_after, 12);
  assertEquals(cold.res.headers.get("retry-after"), "12");
  limited = false;
  const fresh = await t.get("action=standings&league=l30");
  t.tick(6 * 3600 + 1);
  limited = true;
  const stale = await t.get("action=standings&league=l30");
  assertEquals(stale.res.status, 200);
  assertEquals(stale.body.meta.stale, true);
  assertEquals(stale.body.meta.stale_reason, "RATE_LIMIT_EXCEEDED");
  assertEquals(stale.body.meta.fetched_at, fresh.body.meta.fetched_at);
});

Deno.test("API down: stale copy with its time; no copy: an error, never invented data", async () => {
  let down = false;
  const t = setup((u) => { if (down) throw new TypeError("connection refused"); return realReply(u); });
  down = true;
  const none = await t.get("action=matches&league=l30&view=results");
  assertEquals(none.res.status, 502);
  assertEquals(none.body.ok, false);
  assert(!("data" in none.body));
  down = false;
  const fresh = await t.get("action=standings&league=l30");
  t.tick(6 * 3600 + 1); // expired
  down = true;
  const s = await t.get("action=standings&league=l30");
  assertEquals(s.res.status, 200);
  assertEquals(s.body.meta.source, "stale");
  assertEquals(s.body.meta.stale_reason, "UPSTREAM_UNREACHABLE");
  assertEquals(s.body.meta.fetched_at, fresh.body.meta.fetched_at);
  assertEquals(s.body.data.rows[0].team, "Fallowfield");
});

Deno.test("daily budget: stops calling the API and serves the cached copy instead", async () => {
  const t = setup(realReply, { dailyBudget: 2 });
  await t.get("action=standings&league=l30");
  await t.get("action=matches&league=l30&view=results");
  t.tick(6 * 3600 + 1); // standings expired
  const r = await t.get("action=standings&league=l30");
  assertEquals(r.body.meta.stale, true);
  assertEquals(r.body.meta.stale_reason, "APP_DAILY_BUDGET");
  const u = await t.get("action=matches&league=l30&view=upcoming"); // never cached
  assertEquals(u.res.status, 503);
  assertEquals(t.calls.length, 2);
});

Deno.test("account quota from the API headers: stop at the reserve", async () => {
  const t = setup((u) => {
    const r = realReply(u);
    r.headers.set("X-Quota-Remaining", "3");
    return r;
  });
  await t.get("action=standings&league=l30");
  const r = await t.get("action=matches&league=l30&view=today");
  assertEquals(r.res.status, 503);
  assertEquals(r.body.error.code, "ACCOUNT_QUOTA_LOW");
});

Deno.test("usage separates this app's counters from the account's headers", async () => {
  const t = setup(realReply);
  await t.get("action=standings&league=l30");
  await t.get("action=standings&league=l30");
  const u = (await t.get("action=usage")).body.data;
  assertEquals(u.app.upstream_calls_today, 1);
  assertEquals(u.app.cache_hits_today, 1);
  assertEquals(u.account.limit, 100);
  assertEquals(u.account.remaining, 90);
  assertEquals(u.estimated_remaining, 90);
});

Deno.test("TTLs per kind of data and plan", () => {
  const m = (status_code: string) => ({ status_code } as Match);
  assertEquals(ttlSeconds("today", "paid", [m("live")]), 60);
  assertEquals(ttlSeconds("today", "free", [m("live")]), 900);
  const at = (start_at: string) => ({ status_code: "scheduled", start_at } as Match);
  const now = new Date("2026-12-13T10:00:00Z");
  assertEquals(ttlSeconds("today", "free", [at("2026-12-13T14:00:00Z")], now), 4 * 3600); // wait for kick-off
  assertEquals(ttlSeconds("today", "free", [at("2026-12-13T10:05:00Z")], now), 900); // at least 15 min on Free
  assertEquals(ttlSeconds("today", "paid", [at("2026-12-13T10:05:00Z")], now), 300);
  assertEquals(ttlSeconds("today", "paid", [at("2026-12-13T19:00:00Z")], now), 6 * 3600); // at most 6 h
  assertEquals(ttlSeconds("today", "free", [m("final"), m("postponed")]), 6 * 3600);
  assertEquals(ttlSeconds("today", "free", []), 6 * 3600);
  assertEquals(ttlSeconds("upcoming", "free"), 6 * 3600);
  assertEquals(ttlSeconds("results", "free", [m("final")]), 86400);
  assertEquals(ttlSeconds("results", "free", [m("awaiting_result")]), 900);
  assertEquals(ttlSeconds("standings", "free"), 6 * 3600);
  assertEquals(ttlSeconds("standings", "paid"), 3600);
});

// ---- consumption simulation: one visitor every 5 minutes for 24 hours ----
// Each page view = leagues + matches(today, results, upcoming) + standings + usage.
async function simulateDay(start: string, reply: (u: URL, now: () => Date) => Response, plan: "free" | "paid") {
  let clock = new Date(start);
  const calls: URL[] = [];
  const store = memoryStore();
  const h = createHandler({
    config: config({ plan, dailyBudget: 10_000 }),
    store,
    now: () => clock,
    fetch: ((i: string | URL) => { const u = new URL(String(i)); calls.push(u); return Promise.resolve(reply(u, () => clock)); }) as typeof fetch,
  });
  let views = 0;
  for (let s = 0; s < 86400; s += 300) {
    clock = new Date(new Date(start).getTime() + s * 1000);
    for (const q of ["action=leagues", "action=matches&league=l30&view=today", "action=matches&league=l30&view=results", "action=matches&league=l30&view=upcoming", "action=standings&league=l30", "action=usage"]) {
      await (await h(new Request(`http://fn.local/sports?${q}`, { headers: { Origin: ORIGIN } }))).text();
    }
    views++;
  }
  return { views, upstream: calls.length, byKind: Object.groupBy(calls, (u) => u.pathname.endsWith("standings") ? "standings" : u.searchParams.get("date") ? "today" : u.searchParams.get("order") ? "results" : "upcoming") };
}

Deno.test("consumption: a day without matches (15 Dec 2026, real data) with 288 page views", async () => {
  const r = await simulateDay("2026-12-15T00:00:00Z", realReply, "free");
  console.log("no-match day, free:", r.views, "views ->", r.upstream, "upstream calls", Object.fromEntries(Object.entries(r.byKind).map(([k, v]) => [k, v!.length])));
  assert(r.upstream <= 15);
});

Deno.test("consumption: a match day (13 Dec 2026 kick-offs replayed, status by clock)", async () => {
  // The real 13 Dec fixtures; status follows the fake clock: scheduled -> live (2 h) -> final.
  const day13 = PL_MATCHES.data.filter((m: { start_date: string }) => m.start_date === "2026-12-13");
  const reply = (u: URL, now: () => Date) => {
    if (u.searchParams.get("date") !== "2026-12-13") return realReply(u);
    const data = day13.map((m: { start_at: string }) => {
      const since = (now().getTime() - new Date(m.start_at).getTime()) / 1000;
      return { ...m, status_code: since < 0 ? "scheduled" : since < 7200 ? "live" : "final" };
    });
    return ok({ success: true, data });
  };
  const free = await simulateDay("2026-12-13T00:00:00Z", reply, "free");
  const paid = await simulateDay("2026-12-13T00:00:00Z", reply, "paid");
  console.log("match day, free:", free.views, "views ->", free.upstream, "upstream calls", Object.fromEntries(Object.entries(free.byKind).map(([k, v]) => [k, v!.length])));
  console.log("match day, paid:", paid.views, "views ->", paid.upstream, "upstream calls", Object.fromEntries(Object.entries(paid.byKind).map(([k, v]) => [k, v!.length])));
});
