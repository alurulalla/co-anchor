"use client";

import type { Segment } from "../../lib/api";

// Run-of-show tracker. Click a row to make it active; "Next" advances.
export default function SegmentProgress({
  segments,
  disabled = false,
  onSetActive,
  onAdvance,
}: {
  segments: Segment[];
  disabled?: boolean;
  onSetActive: (id: string) => void;
  onAdvance: () => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="mb-1 flex items-center justify-between">
        <span className="label">Run of Show</span>
        <button onClick={onAdvance} disabled={disabled} className="btn btn-ghost btn-xs">
          Next ▸
        </button>
      </div>

      {segments.map((s, i) => {
        const dot =
          s.status === "done"
            ? "bg-done"
            : s.status === "active"
              ? "bg-live animate-pulse-led text-live"
              : "bg-muted";
        return (
          <button
            key={s.id}
            disabled={disabled}
            onClick={() => onSetActive(s.id)}
            className={`flex items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors ${
              s.status === "active" ? "border-accent bg-accent/10" : "border-line hover:bg-raised"
            }`}
          >
            <span className={`led ${dot}`} />
            <span className="font-mono text-[10px] text-muted">{String(i + 1).padStart(2, "0")}</span>
            <span className={`truncate ${s.status === "done" ? "text-muted line-through" : ""}`}>
              {s.name}
            </span>
          </button>
        );
      })}

      {segments.length === 0 && (
        <p className="font-mono text-xs text-muted">No segments. Add them on the Setup tab.</p>
      )}
    </div>
  );
}
