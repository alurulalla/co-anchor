"use client";

import { useState } from "react";

// Operator cue + emergency controls. Handlers are wired by the page; in Phase 3
// they broadcast to the voice agent over a Supabase Realtime control channel.
export default function CueControls({
  muted,
  disabled,
  onCue,
  onNext,
  onMute,
  onStop,
  onHold,
  onRepeat,
  onInject,
}: {
  muted: boolean;
  disabled: boolean;
  onCue: () => void;
  onNext: () => void;
  onMute: () => void;
  onStop: () => void;
  onHold: () => void;
  onRepeat: () => void;
  onInject: (line: string) => void;
}) {
  const [line, setLine] = useState("");

  return (
    <div className={`flex flex-col gap-3 ${disabled ? "pointer-events-none opacity-50" : ""}`}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button className="btn btn-primary" onClick={onCue}>
          ▶ Trigger AI
        </button>
        <button className="btn btn-ghost" onClick={onNext}>
          ⏭ Next Seg
        </button>
        <button className={`btn ${muted ? "btn-ready" : "btn-ghost"}`} onClick={onMute}>
          {muted ? "▶ Unmute" : "⏸ Mute"}
        </button>
        <button className="btn btn-danger" onClick={onStop}>
          ■ Stop
        </button>
        <button className="btn btn-ghost" onClick={onHold}>
          ⏱ Hold
        </button>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (line.trim()) {
            onInject(line.trim());
            setLine("");
          }
        }}
      >
        <input
          className="input flex-1"
          placeholder="Inject a line — AI speaks it immediately…"
          value={line}
          onChange={(e) => setLine(e.target.value)}
        />
        <button type="submit" className="btn btn-ghost">
          💬 Inject
        </button>
        <button type="button" className="btn btn-ghost" onClick={onRepeat}>
          🔁 Repeat
        </button>
      </form>
    </div>
  );
}
