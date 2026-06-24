"use client";

import { useEffect, useState } from "react";
import {
  EventBrainApi,
  type ContextItem,
  type ContextType,
  type EventBrainDocument,
} from "../lib/api";

const TYPES: { value: ContextType; label: string }[] = [
  { value: "presenter", label: "Presenter" },
  { value: "file", label: "File / deck" },
  { value: "brief", label: "Event brief" },
  { value: "theme", label: "Theme" },
  { value: "bio", label: "Bio" },
  { value: "note", label: "Note" },
];

export default function ContextPanel({
  eventId,
  initial,
}: {
  eventId: string;
  initial: ContextItem[];
}) {
  const [documents, setDocuments] = useState<EventBrainDocument[]>([]);
  const [type, setType] = useState<ContextType>("presenter");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    EventBrainApi.list(eventId)
      .then((docs) => {
        if (docs.length) {
          setDocuments(docs);
          return;
        }
        setDocuments(
          initial.map((item) => ({
            id: item.id,
            eventId: item.eventId,
            title: labelFor(item.type),
            type: item.type,
            source: "legacy-context",
            content: item.content,
            createdAt: "",
          }))
        );
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load Event Brain."));
  }, [eventId, initial]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const document = await EventBrainApi.addText(eventId, {
        type,
        title: title.trim() || labelFor(type),
        content: content.trim(),
      });
      setDocuments((prev) => [document, ...prev.filter((doc) => doc.source !== "legacy-context")]);
      setTitle("");
      setContent("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add Event Brain text.");
    } finally {
      setSaving(false);
    }
  }

  async function handleFileUpload(files: FileList | null) {
    if (!files?.length) return;
    setSaving(true);
    setError(null);
    try {
      const uploaded: EventBrainDocument[] = [];
      for (const file of Array.from(files)) {
        uploaded.push(await EventBrainApi.uploadFile(eventId, { type: "file", file }));
      }
      setDocuments((prev) => [...uploaded, ...prev.filter((doc) => doc.source !== "legacy-context")]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload Event Brain file.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(document: EventBrainDocument) {
    if (document.source === "legacy-context") {
      setDocuments((prev) => prev.filter((item) => item.id !== document.id));
      return;
    }
    await EventBrainApi.remove(eventId, document.id);
    setDocuments((prev) => prev.filter((item) => item.id !== document.id));
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={handleAdd} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={type}
            onChange={(e) => setType(e.target.value as ContextType)}
            className="input max-w-[12rem]"
          >
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            className="input min-w-[12rem] flex-1"
          />
          <label className={`btn btn-ghost btn-xs cursor-pointer ${saving ? "pointer-events-none opacity-60" : ""}`}>
            Upload file
            <input
              type="file"
              multiple
              accept=".txt,.md,.csv,.json,.log,.pdf,.docx,.pptx,text/*,application/pdf"
              onChange={(e) => {
                void handleFileUpload(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
          </label>
          <button type="submit" disabled={saving || !content.trim()} className="btn btn-primary btn-xs">
            {saving ? "Indexing…" : "+ Add"}
          </button>
        </div>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={5}
          placeholder="Paste presenter data, hackathon rules, judging criteria, team/project details, sponsor notes, or logistics..."
          className="input"
        />
        {error && <p className="text-xs text-ready">{error}</p>}
      </form>

      <ul className="grid gap-2 md:grid-cols-2">
        {documents.map((document) => (
          <li
            key={document.id}
            className="flex min-h-[8rem] flex-col justify-between gap-3 rounded-md border border-line bg-base p-3"
          >
            <div className="min-w-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="chip w-fit">{labelFor(document.type)}</span>
                  <span className="truncate text-sm font-medium">{document.title}</span>
                  <span className="truncate font-mono text-[10px] text-muted">{document.source}</span>
                </div>
                <button
                  onClick={() => void handleRemove(document)}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded border border-line text-muted transition-colors hover:border-live/50 hover:text-live-soft"
                  aria-label="Delete Event Brain document"
                  title="Delete"
                >
                  ✕
                </button>
              </div>
              <p
                className={`mt-2 whitespace-pre-wrap text-sm text-fg/90 ${
                  expandedId === document.id ? "" : "max-h-28 overflow-hidden"
                }`}
              >
                {document.content}
              </p>
            </div>
            <button
              onClick={() => setExpandedId((current) => (current === document.id ? null : document.id))}
              className="self-start font-mono text-[11px] uppercase tracking-[0.16em] text-accent transition-colors hover:text-accent-soft"
            >
              {expandedId === document.id ? "Show less" : "View full text"}
            </button>
          </li>
        ))}
        {documents.length === 0 && (
          <li className="font-mono text-xs text-muted">No Event Brain documents indexed yet.</li>
        )}
      </ul>
    </div>
  );
}

function labelFor(type: ContextType) {
  return TYPES.find((t) => t.value === type)?.label ?? type;
}
