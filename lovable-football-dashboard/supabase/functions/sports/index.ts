// Supabase Edge Function entry point. Deploy: supabase functions deploy sports
// Secrets: supabase secrets set SPORTSTATSAPI_KEY=... ALLOWED_ORIGINS=https://your-app.lovable.app
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase itself.
import { createClient } from "npm:@supabase/supabase-js@2";
import { configFromEnv, createHandler } from "./handler.ts";
import { supabaseStore } from "./store.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

Deno.serve(createHandler({
  config: configFromEnv((k) => Deno.env.get(k)),
  store: supabaseStore(db),
  fetch,
  now: () => new Date(),
}));
