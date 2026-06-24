"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EventsApi, type EventType } from "../../../lib/api";
import Panel from "../../../components/ui/Panel";

const TYPES: { value: EventType; label: string }[] = [
  { value: "hackathon", label: "Hackathon" },
  { value: "demo", label: "Demo Day" },
  { value: "allhands", label: "All-hands" },
  { value: "meetup", label: "Meetup" },
];

export default function NewEventPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState<EventType>("hackathon");
  const [duration, setDuration] = useState("");
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const event = await EventsApi.create({
        name,
        type,
        expectedDuration: duration ? Number(duration) : null,
        eventDate: date || null,
      });
      router.push(`/events/${event.id}/setup`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create event.");
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-6 flex items-center gap-3">
        <Link href="/events" className="font-mono text-xs text-muted hover:text-fg">
          ← Events
        </Link>
      </div>

      <Panel title="New Event">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="field">
            <span className="label">Event name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Spring Hackathon 2026"
              className="input"
            />
          </div>

          <div className="field">
            <span className="label">Type</span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as EventType)}
              className="input"
            >
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="field">
              <span className="label">Duration (min)</span>
              <input
                type="number"
                min={0}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="360"
                className="input"
              />
            </div>
            <div className="field">
              <span className="label">Event date</span>
              <input
                type="datetime-local"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-md border border-live/40 bg-live/10 px-3 py-2 text-sm text-live-soft">
              {error}
            </p>
          )}

          <button type="submit" disabled={saving} className="btn btn-primary">
            {saving ? "Creating…" : "Create Event"}
          </button>
        </form>
      </Panel>
    </div>
  );
}
