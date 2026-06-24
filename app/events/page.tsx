"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EventsApi, type Event } from "../../lib/api";
import StatusPill from "../../components/ui/StatusPill";

const TYPE_LABEL: Record<string, string> = {
  hackathon: "Hackathon",
  demo: "Demo Day",
  allhands: "All-hands",
  meetup: "Meetup",
};

export default function EventsListPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      setEvents(await EventsApi.list());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load events.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDelete(id: string) {
    if (!confirm("Delete this event?")) return;
    await EventsApi.remove(id);
    setEvents((prev) => prev.filter((e) => e.id !== id));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Events</h1>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
            {events.length} on the board
          </p>
        </div>
        <Link href="/events/new" className="btn btn-primary">
          + New Event
        </Link>
      </div>

      {loading && <p className="font-mono text-sm text-muted">Loading channels…</p>}
      {error && (
        <div className="panel border-live/40 p-4 text-sm text-live-soft">{error}</div>
      )}

      {!loading && !error && events.length === 0 && (
        <div className="panel grid place-items-center gap-2 p-12 text-center">
          <span className="led bg-muted" />
          <p className="text-muted">No events yet. Spin up your first one.</p>
          <Link href="/events/new" className="btn btn-ghost btn-xs mt-2">
            + New Event
          </Link>
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {events.map((e) => (
          <li key={e.id} className="panel transition-colors hover:border-accent/40">
            <div className="flex items-center justify-between gap-4 p-4">
              <div className="flex min-w-0 items-center gap-4">
                <StatusPill status={e.status} />
                <div className="min-w-0">
                  <Link
                    href={`/events/${e.id}/setup`}
                    className="block truncate font-semibold hover:text-accent"
                  >
                    {e.name}
                  </Link>
                  <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-muted">
                    <span className="chip">{TYPE_LABEL[e.type] ?? e.type}</span>
                    {e.expectedDuration != null && <span>{e.expectedDuration} MIN</span>}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link href={`/events/${e.id}/setup`} className="btn btn-ghost btn-xs">
                  Open
                </Link>
                <button onClick={() => handleDelete(e.id)} className="btn btn-danger btn-xs">
                  Delete
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
