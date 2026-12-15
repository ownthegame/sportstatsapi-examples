import type { CacheRow, Quota, Store, UsageRow } from "./handler.ts";

// Supabase Postgres store: tables sports_cache and sports_usage
// (supabase/migrations/20261215000000_sports_cache.sql). RLS is on with no
// policies, so only this function (service role key) can read or write them.
// deno-lint-ignore no-explicit-any
export function supabaseStore(db: any): Store {
  return {
    async get(key) {
      const { data, error } = await db.from("sports_cache").select("key, body, fetched_at, expires_at").eq("key", key).maybeSingle();
      if (error) throw error;
      return data as CacheRow | null;
    },
    async put(key, body, fetchedAt, ttl) {
      const { error } = await db.from("sports_cache").upsert({
        key,
        body,
        fetched_at: fetchedAt.toISOString(),
        expires_at: new Date(fetchedAt.getTime() + ttl * 1000).toISOString(),
      });
      if (error) throw error;
    },
    async bump(day, d) {
      const { error } = await db.rpc("sports_usage_bump", {
        p_day: day,
        p_upstream: d.upstream ?? 0,
        p_hits: d.hits ?? 0,
        p_stale: d.stale ?? 0,
        p_errors: d.errors ?? 0,
        p_success: d.success?.toISOString() ?? null,
        p_quota: d.quota ?? null,
      });
      if (error) throw error;
    },
    async usage(day) {
      const { data, error } = await db.from("sports_usage").select("*").eq("day", day).maybeSingle();
      if (error) throw error;
      return data as UsageRow | null;
    },
  };
}

// In-memory store with the same behaviour, for tests and the local dev server.
export function memoryStore(): Store & { cache: Map<string, CacheRow>; days: Map<string, UsageRow> } {
  const cache = new Map<string, CacheRow>();
  const days = new Map<string, UsageRow>();
  return {
    cache,
    days,
    get: (key) => Promise.resolve(cache.get(key) ?? null),
    put(key, body, fetchedAt, ttl) {
      cache.set(key, { key, body, fetched_at: fetchedAt.toISOString(), expires_at: new Date(fetchedAt.getTime() + ttl * 1000).toISOString() });
      return Promise.resolve();
    },
    bump(day, d) {
      const u = days.get(day) ?? { day, upstream_calls: 0, cache_hits: 0, stale_served: 0, upstream_errors: 0, last_success_at: null, quota: null as Quota | null };
      u.upstream_calls += d.upstream ?? 0;
      u.cache_hits += d.hits ?? 0;
      u.stale_served += d.stale ?? 0;
      u.upstream_errors += d.errors ?? 0;
      if (d.success) u.last_success_at = d.success.toISOString();
      if (d.quota) u.quota = d.quota;
      days.set(day, u);
      return Promise.resolve();
    },
    usage: (day) => Promise.resolve(days.get(day) ?? null),
  };
}
