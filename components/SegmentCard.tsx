"use client";

import { useEffect, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { SegmentsApi, type Segment, type Speaker } from "../lib/api";

export default function SegmentCard({
  eventId,
  segment,
  index,
  onChange,
  onRemove,
}: {
  eventId: string;
  segment: Segment;
  index: number;
  onChange: (s: Segment) => void;
  onRemove: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: segment.id,
  });
  const [line, setLine] = useState(segment.aiLine ?? "");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(segment.name);
  const [firstSpeaker, setFirstSpeaker] = useState<Speaker>(segment.firstSpeaker);
  const [duration, setDuration] = useState(segment.durationBudget?.toString() ?? "");
  const [generating, setGenerating] = useState(false);
  const [savingDetails, setSavingDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  useEffect(() => {
    setLine(segment.aiLine ?? "");
    setName(segment.name);
    setFirstSpeaker(segment.firstSpeaker);
    setDuration(segment.durationBudget?.toString() ?? "");
  }, [segment.aiLine, segment.name, segment.firstSpeaker, segment.durationBudget]);

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    try {
      const updated = await SegmentsApi.generate(eventId, segment.id);
      setLine(updated.aiLine ?? "");
      onChange(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Generation failed.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveLine() {
    const updated = await SegmentsApi.update(eventId, segment.id, { aiLine: line });
    onChange(updated);
  }

  async function handleSaveDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingDetails(true);
    setError(null);
    try {
      const updated = await SegmentsApi.update(eventId, segment.id, {
        name: name.trim(),
        firstSpeaker,
        durationBudget: duration ? Number(duration) : null,
      });
      onChange(updated);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSavingDetails(false);
    }
  }

  function handleCancelEdit() {
    setName(segment.name);
    setFirstSpeaker(segment.firstSpeaker);
    setDuration(segment.durationBudget?.toString() ?? "");
    setEditing(false);
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-md border bg-base p-4 ${
        isDragging ? "border-accent shadow-glow" : "border-line"
      }`}
    >
      {editing ? (
        <form onSubmit={handleSaveDetails} className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] text-muted">{String(index + 1).padStart(2, "0")}</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="input min-w-[12rem] flex-1"
          />
          <select
            value={firstSpeaker}
            onChange={(e) => setFirstSpeaker(e.target.value as Speaker)}
            className="input w-32"
          >
            <option value="ai">AI first</option>
            <option value="human">Human first</option>
          </select>
          <input
            type="number"
            min={0}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            placeholder="min"
            className="input w-20"
          />
          <button type="submit" disabled={savingDetails} className="btn btn-primary btn-xs">
            {savingDetails ? "Saving…" : "Save"}
          </button>
          <button type="button" onClick={handleCancelEdit} className="btn btn-ghost btn-xs">
            Cancel
          </button>
        </form>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              {...attributes}
              {...listeners}
              className="cursor-grab font-mono text-muted hover:text-fg active:cursor-grabbing"
              aria-label="Drag to reorder"
            >
              ⠿
            </button>
            <span className="font-mono text-[10px] text-muted">{String(index + 1).padStart(2, "0")}</span>
            <span className="truncate font-medium">{segment.name}</span>
            <span className={`chip ${segment.firstSpeaker === "ai" ? "text-accent" : "text-fg"}`}>
              {segment.firstSpeaker}
            </span>
            {segment.durationBudget != null && (
              <span className="font-mono text-[11px] text-muted">{segment.durationBudget}m</span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => setEditing(true)}
              className="btn btn-ghost btn-xs"
              aria-label="Edit segment"
            >
              Edit
            </button>
            <button
              onClick={() => onRemove(segment.id)}
              className="text-muted transition-colors hover:text-live-soft"
              aria-label="Remove segment"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-col gap-2">
        <textarea
          value={line}
          onChange={(e) => setLine(e.target.value)}
          onBlur={handleSaveLine}
          rows={2}
          placeholder="AI line — write manually or generate with Claude…"
          className="input bg-panel text-sm"
        />
        <div className="flex items-center gap-3">
          <button onClick={handleGenerate} disabled={generating} className="btn btn-ghost btn-xs border-accent/40 text-accent hover:bg-accent/10">
            {generating ? "Generating…" : "✨ Generate with Claude"}
          </button>
          {error && <span className="text-xs text-live-soft">{error}</span>}
        </div>
      </div>
    </div>
  );
}
