// Local stand-in for Supabase: runs the same handler with an in-memory cache
// at http://localhost:8787/functions/v1/sports (the real API, your real key).
// Run: SPORTSTATSAPI_KEY=sk_live_... ALLOWED_ORIGINS=http://localhost:5173 deno run --allow-net --allow-env dev/serve-local.ts
// Dev-only switches (not in the edge function): POST /__dev/upstream-down, /__dev/upstream-up, /__dev/expire-cache
import { configFromEnv, createHandler } from "../supabase/functions/sports/handler.ts";
import { memoryStore } from "../supabase/functions/sports/store.ts";

const store = memoryStore();
let down = false;
const handler = createHandler({
  config: configFromEnv((k) => Deno.env.get(k)),
  store,
  now: () => new Date(),
  fetch: (input, init) => {
    console.log(new Date().toISOString(), down ? "UPSTREAM (simulated down)" : "UPSTREAM", String(input).replace(/^https:\/\/[^/]+/, ""));
    return down ? Promise.reject(new TypeError("simulated outage")) : fetch(input, init);
  },
});

Deno.serve({ port: 8787 }, (req) => {
  const { pathname } = new URL(req.url);
  if (req.method === "POST" && pathname === "/__dev/upstream-down") return (down = true), new Response("down\n");
  if (req.method === "POST" && pathname === "/__dev/upstream-up") return (down = false), new Response("up\n");
  if (req.method === "POST" && pathname === "/__dev/expire-cache") {
    for (const row of store.cache.values()) row.expires_at = new Date(0).toISOString();
    return new Response("expired\n");
  }
  if (pathname === "/functions/v1/sports") return handler(req);
  return new Response("not found", { status: 404 });
});
