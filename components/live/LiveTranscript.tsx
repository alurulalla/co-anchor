"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "../../lib/supabase/client";
import type { Transcript } from "../../lib/api";

// Subscribes to new transcript rows via Supabase Realtime; AI lines are blue,
// human lines green. Auto-scrolls.
export default function LiveTranscript({
  eventId,
  initial,
}: {
  eventId: string;
  initial: Transcript[];
}) {
  const [lines, setLines] = useState<Transcript[]>(initial);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const channel = supabase
      .channel(`transcripts:${eventId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "transcripts", filter: `eventId=eq.${eventId}` },
        (payload) => {
          const row = payload.new as Transcript;
          setLines((prev) => (prev.some((l) => l.id === row.id) ? prev : [...prev, row]));
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines.length]);

  return (
    <div className="flex max-h-[20rem] flex-col gap-2 overflow-y-auto pr-1">
      {lines.length === 0 && <p className="font-mono text-xs text-muted">Transcript will appear here once the event goes live.</p>}
      {lines.map((l) => (
        <div key={l.id} className="text-sm leading-relaxed">
          <span
            className={`mr-2 font-mono text-[10px] uppercase tracking-wider ${
              l.speaker === "ai" ? "text-accent" : "text-done"
            }`}
          >
            {l.speaker === "ai" ? "AI" : "Human"}
          </span>
          <span className="text-fg/90">{l.content}</span>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
}
