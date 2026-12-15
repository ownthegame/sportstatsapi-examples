// Real-API check of the edge function logic (in-memory store instead of Supabase).
// Uses about 7 requests of your daily allowance; waits 13 s between API calls (Free: 5 a minute).
// Run: SPORTSTATSAPI_KEY=sk_live_... deno run --allow-net --allow-env tests/live_check.ts
import { callUpstream, configFromEnv, createHandler, type Deps } from "../supabase/functions/sports/handler.ts";
import { memoryStore } from "../supabase/functions/sports/store.ts";

const ORIGIN = "http://localhost:5173";
let clockShift = 0;
let failNetwork = false;
let realCalls = 0;
const pacedFetch: typeof fetch = async (input, init) => {
  if (failNetwork) throw new TypeError("simulated network failure");
  if (realCalls++ > 0) await new Promise((r) => setTimeout(r, 13_000));
  return fetch(input, { ...init, signal: AbortSignal.timeout(10_000) }); // the handler's own timeout started before our pause
};
const config = { ...configFromEnv((k) => Deno.env.get(k)), allowedOrigins: [ORIGIN] };
const store = memoryStore();
const deps: Deps = { config, store, fetch: pacedFetch, now: () => new Date(Date.now() + clockShift) };
const h = createHandler(deps);
const get = async (q: string) => {
  const before = realCalls;
  const res = await h(new Request(`http://fn.local/sports?${q}`, { headers: { Origin: ORIGIN } }));
  const body = await res.json();
  return { q, status: res.status, upstream_calls: realCalls - before, source: body.meta?.source ?? null, stale: body.meta?.stale ?? null, error: body.error ?? null, items: Array.isArray(body.data) ? body.data.length : body.data?.rows?.length ?? null, body };
};
const report: Record<string, unknown> = {};
const show = (name: string, r: Awaited<ReturnType<typeof get>>) => {
  const { body: _b, ...rest } = r;
  report[name] = rest;
  console.log(name, JSON.stringify(rest));
};

const page = ["action=matches&league=l30&view=today", "action=matches&league=l30&view=results", "action=matches&league=l30&view=upcoming", "action=standings&league=l30"];

// 1. cold page load: every view comes from the API
let cold = 0;
for (const q of page) { const r = await get(q); cold += r.upstream_calls; show(`cold ${q}`, r); }
// 2. warm page load: every view comes from the cache
let warm = 0;
for (const q of page) { const r = await get(q); warm += r.upstream_calls; show(`warm ${q}`, r); }
report.page_load = { cold_upstream_calls: cold, warm_upstream_calls: warm };
console.log("page load upstream calls: cold", cold, "warm", warm);

// 3. usage: app counters + account headers
const usage = await get("action=usage");
report.usage = usage.body.data;
console.log("usage", JSON.stringify(usage.body.data));

// 4. a sample of the real normalized answers (for the tutorial)
report.sample_results = (await get("action=matches&league=l30&view=results")).body.data.slice(0, 2);
report.sample_standings = (await get("action=standings&league=l30")).body.data.rows.slice(0, 3);

// 5. upstream failure after the cache expired: stale copy with its timestamp
clockShift = 7 * 3600 * 1000; // standings TTL on Free is 6 h
failNetwork = true;
show("stale standings (network down)", await get("action=standings&league=l30"));
failNetwork = false;
clockShift = 0;

// 6. 403: the Free plan refuses an earlier season (called directly: the function itself never asks for it)
try {
  await callUpstream(deps, "/soccer/matches", { league_id: "l30", date: "2025-12-13" });
  report.plan_required = "no error?";
} catch (e) {
  report.plan_required = { status: (e as { status: number }).status, code: (e as { code: string }).code, message: (e as Error).message };
}
console.log("403", JSON.stringify(report.plan_required));

// 7. 401: a wrong server key
const bad = createHandler({ ...deps, store: memoryStore(), config: { ...config, apiKey: "sk_live_this_key_does_not_exist" } });
const badRes = await bad(new Request("http://fn.local/sports?action=standings&league=l30", { headers: { Origin: ORIGIN } }));
report.bad_key = { status: badRes.status, ...(await badRes.json()) };
console.log("401", JSON.stringify(report.bad_key));

report.real_api_calls = realCalls;
console.log("REAL API CALLS:", realCalls);
await Deno.writeTextFile(Deno.env.get("REPORT") ?? "live_check_report.json", JSON.stringify(report, null, 2));
