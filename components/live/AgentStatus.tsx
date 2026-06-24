"use client";

export type AgentState = "silent" | "speaking" | "muted";

const MAP: Record<AgentState, { label: string; cls: string; led: string }> = {
  speaking: { label: "Speaking", cls: "text-live-soft", led: "bg-live animate-pulse-led text-live" },
  silent: { label: "Silent", cls: "text-muted", led: "bg-muted" },
  muted: { label: "Muted", cls: "text-ready", led: "bg-ready" },
};

// AI + human mic indicators for the operator.
export default function AgentStatus({
  status,
  humanSpeaking,
}: {
  status: AgentState;
  humanSpeaking: boolean;
}) {
  const a = MAP[status];
  return (
    <div className="flex items-center gap-5">
      <div className="flex items-center gap-2">
        <span className="label">AI</span>
        <span className={`pill border-line ${a.cls}`}>
          <span className={`led ${a.led}`} />
          {a.label}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="label">Human mic</span>
        <span className={`pill border-line ${humanSpeaking ? "text-done" : "text-muted"}`}>
          <span className={`led ${humanSpeaking ? "bg-done animate-pulse-led text-done" : "bg-muted"}`} />
          {humanSpeaking ? "Active" : "Idle"}
        </span>
      </div>
    </div>
  );
}
