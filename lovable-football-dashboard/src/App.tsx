import { useCallback, useEffect, useState } from "react";
import { callSports, FnError, type Match, type Meta, type StandingRow, type Usage } from "./api";

type View = "today" | "results" | "upcoming";
const REFRESH_MS = 120_000; // asks our function, which answers from its cache until the data's TTL is over

// ---------- data hook ----------

function useSports<T>(params: Record<string, string> | null, refreshMs = REFRESH_MS) {
  const key = params ? new URLSearchParams(params).toString() : "";
  const [state, setState] = useState<{ data?: T; meta?: Meta; error?: FnError; loading: boolean }>({ loading: true });
  const load = useCallback(async () => {
    if (!key) return;
    setState((s) => ({ ...s, loading: true }));
    try {
      const r = await callSports<T>(Object.fromEntries(new URLSearchParams(key)));
      setState({ data: r.data, meta: r.meta, loading: false });
      if (params?.action !== "usage") window.dispatchEvent(new Event("sports-loaded")); // the usage panel re-reads its counters
    } catch (e) {
      // keep what we already show; the error says why it is not newer
      setState((s) => ({ data: s.data, meta: s.meta, error: e as FnError, loading: false }));
    }
  }, [key]);
  useEffect(() => {
    setState({ loading: true });
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), refreshMs);
    return () => clearInterval(t);
  }, [load, refreshMs]);
  return { ...state, reload: load };
}

// ---------- formatting ----------

const time = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—");
// a time today, or the day too when it is another day (24 h TTLs)
const when = (iso?: string | null) =>
  iso && new Date(iso).toDateString() !== new Date().toDateString()
    ? new Date(iso).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })
    : time(iso);
const LIVE = new Set(["live", "halftime", "intermission"]);

function errorText(e: FnError): string {
  switch (e.code) {
    case "RATE_LIMIT_EXCEEDED":
      return `Too many requests this minute. Try again in ${e.retryAfter ?? 60} s.`;
    case "QUOTA_EXCEEDED":
    case "APP_DAILY_BUDGET":
    case "ACCOUNT_QUOTA_LOW":
      return "Today's API allowance is used up. It resets at 00:00 UTC.";
    case "PLAN_REQUIRED":
    case "FEATURE_NOT_IN_PLAN":
      return `Not included in this API plan. ${e.message}`;
    case "UPSTREAM_AUTH":
      return "The server's API key was rejected. (Site owner: check the SPORTSTATSAPI_KEY secret.)";
    default:
      return "Sports data is temporarily unavailable. Please try again later.";
  }
}

// ---------- small components ----------

function Freshness({ meta, error }: { meta?: Meta; error?: FnError }) {
  if (!meta?.fetched_at) return null;
  if (meta.stale)
    return (
      <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-800" role="status">
        Showing saved data from {time(meta.fetched_at)}. Could not refresh: {meta.stale_message ?? meta.stale_reason}
      </p>
    );
  return (
    <p className="mt-2 text-xs text-slate-500">
      Updated {time(meta.fetched_at)} · {meta.source === "cache" ? "from cache" : "fresh from API"} · next refresh after {when(meta.expires_at)}
      {meta.data_delay_seconds ? ` · data up to ${Math.round(meta.data_delay_seconds / 60)} min late on this plan` : ""}
      {error ? ` · last refresh failed: ${errorText(error)}` : ""}
    </p>
  );
}

function Panel({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function Loading() {
  return <div className="space-y-2" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-9 animate-pulse rounded bg-slate-100" />)}</div>;
}

function ErrorBox({ error }: { error: FnError }) {
  return <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{errorText(error)}</p>;
}

function MatchRow({ m }: { m: Match }) {
  const live = LIVE.has(m.status_code);
  const final = m.status_code.startsWith("final");
  const showScore = m.home.score !== null && m.away.score !== null;
  return (
    <li className="grid grid-cols-[4.5rem_1fr_auto_1fr] items-center gap-2 border-b border-slate-100 py-2 text-sm last:border-0">
      <span className="text-xs text-slate-500">
        {live ? <span className="rounded bg-red-600 px-1.5 py-0.5 font-semibold text-white">{m.minute ? `${m.minute}'` : m.status}</span>
          : final ? m.status
          : m.status_code === "scheduled" ? time(m.start_at)
          : m.status}
      </span>
      <span className="truncate text-right font-medium text-slate-800">{m.home.name}</span>
      <span className="min-w-12 rounded bg-slate-100 px-2 py-0.5 text-center font-semibold tabular-nums text-slate-900">
        {showScore ? `${m.home.score} - ${m.away.score}` : "vs"}
      </span>
      <span className="truncate font-medium text-slate-800">{m.away.name}</span>
      {m.live_score_note && <span className="col-span-4 text-xs text-slate-500">Live score is on paid plans; the result appears at full time.</span>}
    </li>
  );
}

function Matches({ league }: { league: string }) {
  const [view, setView] = useState<View>("today");
  // Only the open tab is loaded: a first visit costs at most 2 API calls (today + table).
  const r = useSports<Match[]>({ action: "matches", league, view });
  const empty = { today: "No matches today in this league.", results: "No results in the last 3 days.", upcoming: "No matches in the next 3 days." }[view];
  let lastDay = "";
  return (
    <Panel
      title="Matches"
      right={
        <div className="flex rounded-lg bg-slate-100 p-0.5 text-sm" role="tablist">
          {(["today", "results", "upcoming"] as View[]).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
              className={`rounded-md px-3 py-1 capitalize ${view === v ? "bg-white font-medium text-slate-900 shadow-sm" : "text-slate-600"}`}>
              {v}
            </button>
          ))}
        </div>
      }
    >
      {r.loading && !r.data ? <Loading /> : r.error && !r.data ? <ErrorBox error={r.error} /> : r.data?.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">{empty}</p>
      ) : (
        <ul>
          {r.data?.map((m) => {
            const d = new Date(m.start_at).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
            const header = view !== "today" && d !== lastDay ? ((lastDay = d), <li key={d} className="pt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">{d}</li>) : null;
            return [header, <MatchRow key={m.code ?? m.start_at + m.home.name} m={m} />];
          })}
        </ul>
      )}
      <Freshness meta={r.meta} error={r.data ? r.error : undefined} />
    </Panel>
  );
}

function Standings({ league }: { league: string }) {
  const r = useSports<{ season: string | null; rows: StandingRow[] }>({ action: "standings", league });
  return (
    <Panel title={`Table${r.data?.season ? ` ${r.data.season}` : ""}`}>
      {r.loading && !r.data ? <Loading /> : r.error && !r.data ? <ErrorBox error={r.error} /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-xs text-slate-500">
              <tr><th className="py-1 text-left">#</th><th className="text-left">Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr>
            </thead>
            <tbody>
              {r.data?.rows.map((t) => (
                <tr key={`${t.group}-${t.team}`} className="border-t border-slate-100 text-center" title={t.note ?? undefined}>
                  <td className="py-1.5 text-left text-slate-500">{t.position}</td>
                  <td className="text-left font-medium text-slate-800">{t.team}</td>
                  <td>{t.played}</td><td>{t.won}</td><td>{t.drawn}</td><td>{t.lost}</td>
                  <td>{t.goal_difference > 0 ? `+${t.goal_difference}` : t.goal_difference}</td>
                  <td className="font-semibold">{t.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Freshness meta={r.meta} error={r.data ? r.error : undefined} />
    </Panel>
  );
}

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-lg font-semibold tabular-nums text-slate-900">{value}</div>
      {hint && <div className="text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

function UsagePanel() {
  const r = useSports<Usage>({ action: "usage" }, 60_000);
  const { reload } = r;
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const on = () => { clearTimeout(t); t = setTimeout(reload, 300); };
    window.addEventListener("sports-loaded", on);
    return () => { window.removeEventListener("sports-loaded", on); clearTimeout(t); };
  }, [reload]);
  const u = r.data;
  return (
    <Panel title="API usage today">
      {!u ? (r.error ? <ErrorBox error={r.error} /> : <Loading />) : (
        <>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">This app (counted in our database)</h3>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="API requests" value={`${u.app.upstream_calls_today} / ${u.app.daily_budget}`} hint="app's daily budget" />
            <Stat label="Served from cache" value={u.app.cache_hits_today} hint="no API request used" />
            <Stat label="Stale copies served" value={u.app.stale_served_today} />
            <Stat label="Last successful update" value={time(u.app.last_success_at)} />
          </div>
          <h3 className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">Whole API account (from the API's headers)</h3>
          {u.account?.limit != null ? (
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Requests left today" value={`${u.account.remaining} / ${u.account.limit}`} hint={`resets ${time(u.account.reset)}`} />
              <Stat label="Per-minute limit" value={u.account.rate_limit ?? "—"} hint={`as of ${time(u.account.seen_at)}`} />
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              {u.account ? "This plan reports no daily quota." : "No API answer yet today, so the account's allowance is unknown."}
              {u.estimated_remaining != null && ` Estimated left: ${u.estimated_remaining}.`}
            </p>
          )}
          <p className="mt-3 text-xs text-slate-500">
            The account numbers include every app and key on the account; this app's numbers only count its own requests.
            {u.plan === "free" && " Free plan: data is up to 15 minutes late."}
          </p>
        </>
      )}
    </Panel>
  );
}

// ---------- page ----------

export default function App() {
  const leagues = useSports<{ code: string; name: string }[]>({ action: "leagues" }, 3_600_000);
  const [league, setLeague] = useState("l30");
  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Football dashboard</h1>
          <p className="text-sm text-slate-500">Fixtures, results and tables, refreshed only as often as the data changes.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          League
          <select value={league} onChange={(e) => setLeague(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5">
            {(leagues.data ?? [{ code: "l30", name: "Premier League" }]).map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </label>
      </header>
      <main className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-4">
          <Matches key={`m-${league}`} league={league} />
          <UsagePanel />
        </div>
        <Standings key={`s-${league}`} league={league} />
      </main>
      <footer className="mt-6 text-center text-xs text-slate-500">
        Data: <a className="underline" href="https://sportstatsapi.com" target="_blank" rel="noopener">SportStatsAPI</a>
      </footer>
    </div>
  );
}
