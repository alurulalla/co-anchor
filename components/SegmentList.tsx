"use client";

import { useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { SegmentsApi, type Segment, type Speaker } from "../lib/api";
import SegmentCard from "./SegmentCard";

export default function SegmentList({
  eventId,
  initial,
}: {
  eventId: string;
  initial: Segment[];
}) {
  const [segments, setSegments] = useState<Segment[]>(initial);
  const [name, setName] = useState("");
  const [firstSpeaker, setFirstSpeaker] = useState<Speaker>("ai");
  const [duration, setDuration] = useState("");

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const segment = await SegmentsApi.add(eventId, {
      name: name.trim(),
      firstSpeaker,
      durationBudget: duration ? Number(duration) : null,
    });
    setSegments((prev) => [...prev, segment]);
    setName("");
    setDuration("");
  }

  function handleChange(updated: Segment) {
    setSegments((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  }

  async function handleRemove(id: string) {
    await SegmentsApi.remove(eventId, id);
    setSegments((prev) => prev.filter((s) => s.id !== id));
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = segments.findIndex((s) => s.id === active.id);
    const newIndex = segments.findIndex((s) => s.id === over.id);
    const reordered = arrayMove(segments, oldIndex, newIndex);
    setSegments(reordered);
    await SegmentsApi.reorder(eventId, reordered.map((s) => s.id));
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Segment name"
          className="input flex-1 min-w-[12rem]"
        />
        <select
          value={firstSpeaker}
          onChange={(e) => setFirstSpeaker(e.target.value as Speaker)}
          className="input max-w-[9rem]"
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
        <button type="submit" className="btn btn-primary">
          + Add
        </button>
      </form>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={segments.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-3">
            {segments.map((s, i) => (
              <SegmentCard
                key={s.id}
                eventId={eventId}
                segment={s}
                index={i}
                onChange={handleChange}
                onRemove={handleRemove}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {segments.length === 0 && (
        <p className="font-mono text-xs text-muted">
          No segments yet. Add your first run-of-show item.
        </p>
      )}
    </div>
  );
}
