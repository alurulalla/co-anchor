import { createBrowserClient } from "@supabase/ssr";

// Browser Supabase client. Uses @supabase/ssr so the auth session is stored in
// cookies — shared with middleware and server routes. Safe in client
// components for data reads/writes and realtime (subject to RLS).
// Placeholders keep construction from throwing when env is absent at build time.
export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key"
);
