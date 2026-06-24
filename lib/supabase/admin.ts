import { createClient } from "@supabase/supabase-js";

// Service-role Supabase client — SERVER ONLY (route handlers). Bypasses RLS.
// Never import this into a client component.
// Placeholders keep createClient from throwing at build/import time when env is
// absent; real requests still fail cleanly (caught → 503) if not configured.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "placeholder-service-key";

export const supabaseAdmin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
