import type { EventStatus } from "../../lib/api";

const STATUS: Record<EventStatus, { label: string; cls: string; led: string; pulse?: boolean }> = {
  draft: { label: "Draft", cls: "border-line text-muted", led: "bg-muted" },
  ready: { label: "Ready", cls: "border-ready/40 text-ready bg-ready/10", led: "bg-ready" },
  live: { label: "On Air", cls: "border-live/50 text-live-soft bg-live/10", led: "bg-live text-live", pulse: true },
  completed: { label: "Done", cls: "border-done/40 text-done bg-done/10", led: "bg-done" },
};

// Broadcast-style status badge with a leading LED. Live pulses red.
export default function StatusPill({ status }: { status: EventStatus }) {
  const s = STATUS[status] ?? STATUS.draft;
  return (
    <span className={`pill ${s.cls}`}>
      <span className={`led ${s.led} ${s.pulse ? "animate-pulse-led" : ""}`} />
      {s.label}
    </span>
  );
}
