"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "../../lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const next = safeNextPath(search.get("next"));

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({ email, password });
      setBusy(false);
      if (error) return setError(error.message);
      // If email confirmation is on, there's no session yet.
      if (!data.session) {
        return setNotice("Account created. Check your email to confirm, then sign in.");
      }
      router.push(next);
      router.refresh();
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return setError(error.message);
    router.push(next);
    router.refresh();
  }

  return (
    <div className="mx-auto mt-10 max-w-sm">
      <div className="panel">
        <header className="panel-header">
          <span className="panel-title">Operator Sign-in</span>
          <span className="led bg-live animate-pulse-led text-live" />
        </header>
        <div className="panel-body">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="field">
              <span className="label">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="operator@event.io"
                className="input"
              />
            </div>
            <div className="field">
              <span className="label">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                placeholder="••••••••"
                className="input"
              />
            </div>

            {error && (
              <p className="rounded-md border border-live/40 bg-live/10 px-3 py-2 text-sm text-live-soft">
                {error}
              </p>
            )}
            {notice && (
              <p className="rounded-md border border-done/40 bg-done/10 px-3 py-2 text-sm text-done">
                {notice}
              </p>
            )}

            <button type="submit" disabled={busy} className="btn btn-primary">
              {busy ? "…" : mode === "signin" ? "Sign in" : "Create account"}
            </button>
          </form>

          <button
            onClick={() => {
              setMode((m) => (m === "signin" ? "signup" : "signin"));
              setError(null);
              setNotice(null);
            }}
            className="mt-4 font-mono text-[11px] uppercase tracking-[0.15em] text-muted hover:text-fg"
          >
            {mode === "signin" ? "→ Create an account" : "→ Have an account? Sign in"}
          </button>
        </div>
      </div>
    </div>
  );
}

function safeNextPath(value: string | null): string {
  if (!value) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

export default function LoginPage() {
  return (
    <Suspense fallback={<p className="font-mono text-sm text-muted">Loading…</p>}>
      <LoginForm />
    </Suspense>
  );
}
