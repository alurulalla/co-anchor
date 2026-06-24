import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import AuthButton from "../components/AuthButton";

export const metadata: Metadata = {
  title: "Co-Anchor AI — Control Room",
  description: "AI voice co-anchor for live events",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <header className="sticky top-0 z-30 border-b border-line bg-rack/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
            <Link href="/" className="group flex items-center gap-2.5">
              <span className="led bg-live animate-pulse-led text-live" />
              <span className="font-mono text-sm font-semibold uppercase tracking-[0.22em] text-fg">
                Co&#8209;Anchor<span className="text-accent"> AI</span>
              </span>
            </Link>
            <nav className="flex items-center gap-1">
              <Link
                href="/events"
                className="rounded-md px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-muted transition-colors hover:bg-raised hover:text-fg"
              >
                Events
              </Link>
              <Link
                href="/settings"
                className="rounded-md px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-muted transition-colors hover:bg-raised hover:text-fg"
              >
                Settings
              </Link>
              <AuthButton />
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-10">{children}</main>
      </body>
    </html>
  );
}
