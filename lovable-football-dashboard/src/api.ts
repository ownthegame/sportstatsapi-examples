// The browser only ever talks to our own `sports` edge function.
// The SportStatsAPI key lives in a Supabase secret and never reaches this code.
const BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/sports`;
const PUBLIC_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ""; // Supabase anon/publishable key: public by design

export interface Meta {
  source: "cache" | "upstream" | "stale" | "config" | "local";
  fetched_at?: string;
  expires_at?: string;
  stale?: boolean;
  stale_reason?: string;
  stale_message?: string;
  data_delay_seconds?: number | null;
}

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
  live_score_note: string | null;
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

export interface Usage {
  plan: "free" | "paid";
  app: {
    upstream_calls_today: number;
    cache_hits_today: number;
    stale_served_today: number;
    upstream_errors_today: number;
    daily_budget: number;
    last_success_at: string | null;
  };
  account: { limit: number | null; remaining: number | null; reset: string | null; rate_limit: number | null; rate_remaining: number | null; seen_at: string } | null;
  estimated_remaining: number | null;
}

export class FnError extends Error {
  constructor(public code: string, message: string, public retryAfter: number | null) {
    super(message);
  }
}

export async function callSports<T>(params: Record<string, string>): Promise<{ data: T; meta: Meta }> {
  let res: Response;
  try {
    res = await fetch(`${BASE}?${new URLSearchParams(params)}`, {
      headers: PUBLIC_KEY ? { apikey: PUBLIC_KEY, Authorization: `Bearer ${PUBLIC_KEY}` } : {},
    });
  } catch {
    throw new FnError("NETWORK", "Could not reach the server. Check your connection.", null);
  }
  const body = await res.json().catch(() => null);
  if (!body?.ok) throw new FnError(body?.error?.code ?? `HTTP_${res.status}`, body?.error?.message ?? "Unexpected answer.", body?.error?.retry_after ?? null);
  return body;
}
