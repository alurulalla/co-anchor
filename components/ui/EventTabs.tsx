import Link from "next/link";

const TABS = [
  ["setup", "Setup"],
  ["rehearse", "Rehearse"],
  ["live", "Live"],
  ["recap", "Recap"],
] as const;

// Segmented "console" tab strip for an event's phases.
export default function EventTabs({ id, active }: { id: string; active: string }) {
  return (
    <nav className="inline-flex rounded-md border border-line bg-panel p-1">
      {TABS.map(([slug, label]) => {
        const isActive = slug === active;
        return (
          <Link
            key={slug}
            href={`/events/${id}/${slug}`}
            aria-current={isActive ? "page" : undefined}
            className={`rounded px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.15em] transition-colors ${
              isActive ? "bg-accent text-white" : "text-muted hover:bg-raised hover:text-fg"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
