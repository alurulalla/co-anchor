"use client";

import { useEffect, useMemo, useState } from "react";
import {
  EventsApi,
  TranscriptApi,
  RecapApi,
  type EventDetail,
  type Transcript,
  type Recap,
} from "../../../../lib/api";
import EventTabs from "../../../../components/ui/EventTabs";
import StatusPill from "../../../../components/ui/StatusPill";
import Panel from "../../../../components/ui/Panel";

// ---- helpers -------------------------------------------------------------

function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return [h, m, ss].map((n) => String(n).padStart(2, "0")).join(":");
}

function dur(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m ${s % 60}s` : `${s}s`;
}

interface LogRow {
  name: string;
  offset: number;
  duration: number;
  who: string;
}

function buildLog(segments: { id: string; name: string }[], transcripts: Transcript[]) {
  if (transcripts.length === 0) return { rows: [] as LogRow[], total: 0 };
  const start = new Date(transcripts[0].timestamp).getTime();
  const end = new Date(transcripts[transcripts.length - 1].timestamp).getTime();

  const rows: LogRow[] = [];
  for (const seg of segments) {
    const lines = transcripts.filter((t) => t.segmentId === seg.id);
    if (lines.length === 0) continue;
    const segStart = new Date(lines[0].timestamp).getTime();
    const segEnd = new Date(lines[lines.length - 1].timestamp).getTime();
    const speakers = new Set(lines.map((l) => l.speaker));
    rows.push({
      name: seg.name,
      offset: (segStart - start) / 1000,
      duration: (segEnd - segStart) / 1000,
      who: speakers.size > 1 ? "Both" : speakers.has("ai") ? "AI" : "Human",
    });
  }
  return { rows, total: (end - start) / 1000 };
}

function copy(text: string) {
  void navigator.clipboard?.writeText(text);
}

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ---- page ----------------------------------------------------------------

export default function RecapPage({ params }: { params: { id: string } }) {
  const id = params.id;
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [transcripts, setTranscripts] = useState<Transcript[]>([]);
  const [recap, setRecap] = useState<Recap | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([EventsApi.get(id), TranscriptApi.list(id), RecapApi.get(id)])
      .then(([e, t, r]) => {
        setEvent(e);
        setTranscripts(t);
        setRecap(r);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load event."));
  }, [id]);

  const log = useMemo(
    () => (event ? buildLog(event.segments, transcripts) : { rows: [], total: 0 }),
    [event, transcripts]
  );

  const transcriptText = useMemo(() => {
    if (transcripts.length === 0) return "";
    const start = new Date(transcripts[0].timestamp).getTime();
    return transcripts
      .map((t) => {
        const off = (new Date(t.timestamp).getTime() - start) / 1000;
        return `[${clock(off)}] ${t.speaker === "ai" ? "AI" : "Human"}: ${t.content}`;
      })
      .join("\n");
  }, [transcripts]);

  const logText = useMemo(() => {
    if (!event) return "";
    const head = `Event: ${event.name}\nDate: ${
      event.eventDate ? new Date(event.eventDate).toLocaleString() : "—"
    }\nDuration: ${dur(log.total)}\n${"─".repeat(40)}`;
    const body = log.rows
      .map((r) => `${clock(r.offset)}   ${r.name.padEnd(28)} [${r.who}]   ${dur(r.duration)}`)
      .join("\n");
    return `${head}\n${body}\n${"─".repeat(40)}\nTotal: ${dur(log.total)}`;
  }, [event, log]);

  const recapText = useMemo(() => {
    if (!recap) return "";
    return [
      `KEY ANNOUNCEMENTS\n${recap.announcements ?? ""}`,
      `SPEAKERS COVERED\n${recap.speakers ?? ""}`,
      `Q&A SUMMARY\n${recap.qaSummary ?? ""}`,
      `HIGHLIGHTS\n${recap.highlights ?? ""}`,
    ].join("\n\n");
  }, [recap]);

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    try {
      setRecap(await RecapApi.generate(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Recap generation failed.");
    } finally {
      setGenerating(false);
    }
  }

  if (error && !event) return <p className="text-live-soft">{error}</p>;
  if (!event) return <p className="font-mono text-sm text-muted">Loading…</p>;

  const sections: [string, string | null][] = [
    ["Key Announcements", recap?.announcements ?? null],
    ["Speakers Covered", recap?.speakers ?? null],
    ["Q&A Summary", recap?.qaSummary ?? null],
    ["Highlights", recap?.highlights ?? null],
  ];

  return (
    <div className="flex flex-col gap-6">
      <EventTabs id={id} active="recap" />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <StatusPill status={event.status} />
          <h1 className="text-2xl font-bold tracking-tight">{event.name}</h1>
        </div>
        <button onClick={handleGenerate} disabled={generating} className="btn btn-primary">
          {generating ? "Generating…" : recap ? "↻ Regenerate Recap" : "✨ Generate Recap"}
        </button>
      </div>

      {error && <div className="panel border-live/40 p-3 text-sm text-live-soft">{error}</div>}

      {/* Recap */}
      <Panel
        title="Recap"
        action={
          recap && (
            <div className="flex gap-2">
              <button onClick={() => copy(recapText)} className="btn btn-ghost btn-xs">
                Copy
              </button>
              <button
                onClick={() => download(`${event.name}-recap.txt`, recapText)}
                className="btn btn-ghost btn-xs"
              >
                Download
              </button>
            </div>
          )
        }
      >
        {!recap ? (
          <p className="text-sm text-muted">
            No recap yet. Click <span className="text-fg">Generate Recap</span> to have Claude
            summarize the transcript{transcripts.length === 0 ? " (none captured yet)" : ""}.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {sections.map(([title, body]) => (
              <div key={title} className="rounded-md border border-line bg-base p-3">
                <div className="mb-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
                  {title}
                </div>
                <p className="whitespace-pre-wrap text-sm text-fg/90">{body || "—"}</p>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* Timestamp log */}
      <Panel
        title="Segment Timestamp Log"
        action={
          log.rows.length > 0 && (
            <button
              onClick={() => download(`${event.name}-timestamps.txt`, logText)}
              className="btn btn-ghost btn-xs"
            >
              Download
            </button>
          )
        }
      >
        {log.rows.length === 0 ? (
          <p className="text-sm text-muted">No timed segments yet — runs appear here after a live event.</p>
        ) : (
          <table className="w-full font-mono text-xs">
            <thead className="text-muted">
              <tr className="text-left">
                <th className="py-1 font-normal">Start</th>
                <th className="py-1 font-normal">Segment</th>
                <th className="py-1 font-normal">Who</th>
                <th className="py-1 text-right font-normal">Length</th>
              </tr>
            </thead>
            <tbody>
              {log.rows.map((r, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="py-1.5 text-accent">{clock(r.offset)}</td>
                  <td className="py-1.5 text-fg/90">{r.name}</td>
                  <td className="py-1.5 text-muted">{r.who}</td>
                  <td className="py-1.5 text-right text-muted">{dur(r.duration)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      {/* Transcript */}
      <Panel
        title={`Full Transcript (${transcripts.length})`}
        action={
          transcripts.length > 0 && (
            <div className="flex gap-2">
              <button onClick={() => copy(transcriptText)} className="btn btn-ghost btn-xs">
                Copy
              </button>
              <button
                onClick={() => download(`${event.name}-transcript.txt`, transcriptText)}
                className="btn btn-ghost btn-xs"
              >
                Download
              </button>
            </div>
          )
        }
      >
        {transcripts.length === 0 ? (
          <p className="text-sm text-muted">No transcript captured for this event.</p>
        ) : (
          <div className="flex max-h-[24rem] flex-col gap-1.5 overflow-y-auto pr-1 text-sm">
            {transcripts.map((t) => (
              <div key={t.id}>
                <span
                  className={`mr-2 font-mono text-[10px] uppercase ${
                    t.speaker === "ai" ? "text-accent" : "text-done"
                  }`}
                >
                  {t.speaker === "ai" ? "AI" : "Human"}
                </span>
                <span className="text-fg/90">{t.content}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
