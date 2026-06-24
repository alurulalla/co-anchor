"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase/client";
import { QaApi, type QaQuestion } from "../../lib/api";

// Realtime Q&A queue. Manual entry + (Phase 4) Google-Form pulls land here.
// "Read next" hands the oldest pending question to the AI (the page wires the
// onRead callback to speak it on the transcript).
export default function QAQueue({
  eventId,
  initial,
  onRead,
}: {
  eventId: string;
  initial: QaQuestion[];
  onRead: (q: QaQuestion) => void;
}) {
  const [items, setItems] = useState<QaQuestion[]>(initial);
  const [text, setText] = useState("");

  useEffect(() => {
    const channel = supabase
      .channel(`qa:${eventId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "qa_questions", filter: `eventId=eq.${eventId}` },
        (payload) => {
          setItems((prev) => {
            if (payload.eventType === "INSERT") {
              const row = payload.new as QaQuestion;
              return prev.some((q) => q.id === row.id) ? prev : [...prev, row];
            }
            if (payload.eventType === "UPDATE") {
              const row = payload.new as QaQuestion;
              return prev.map((q) => (q.id === row.id ? row : q));
            }
            if (payload.eventType === "DELETE") {
              return prev.filter((q) => q.id !== (payload.old as QaQuestion).id);
            }
            return prev;
          });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventId]);

  const pending = items.filter((q) => q.status === "pending");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    await QaApi.add(eventId, text.trim());
    setText("");
  }

  async function readNext() {
    const next = pending[0];
    if (!next) return;
    await QaApi.setStatus(next.id, "read");
    onRead(next);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="label">Q&amp;A Queue ({pending.length} pending)</span>
        <button onClick={readNext} disabled={pending.length === 0} className="btn btn-primary btn-xs">
          Read Next Q
        </button>
      </div>

      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          className="input flex-1"
          placeholder="Add a question manually…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn btn-ghost btn-xs">
          + Add
        </button>
      </form>

      <ul className="flex max-h-[18rem] flex-col gap-1.5 overflow-y-auto pr-1">
        {items.length === 0 && <li className="font-mono text-xs text-muted">No questions yet.</li>}
        {items.map((q) => (
          <li
            key={q.id}
            className={`flex items-start justify-between gap-2 rounded-md border border-line px-3 py-2 text-sm ${
              q.status !== "pending" ? "opacity-50" : ""
            }`}
          >
            <div className="min-w-0">
              <span className={q.status === "read" ? "line-through" : ""}>{q.question}</span>
              {q.status !== "pending" && (
                <span className="ml-2 font-mono text-[10px] uppercase text-muted">{q.status}</span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2 font-mono text-[11px]">
              {q.status === "pending" && (
                <button
                  onClick={() => QaApi.setStatus(q.id, "skipped")}
                  className="text-muted hover:text-ready"
                >
                  skip
                </button>
              )}
              <button onClick={() => QaApi.remove(q.id)} className="text-muted hover:text-live-soft">
                ✕
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
