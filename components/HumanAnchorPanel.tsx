"use client";

import { useState } from "react";
import { HumanAnchorsApi, type HumanAnchor, type HumanAnchorInput } from "../lib/api";

const EMPTY_FORM: HumanAnchorInput = {
  name: "",
  role: "",
  pronunciation: "",
  bio: "",
  handoffNotes: "",
  cuePhrases: "",
};

export default function HumanAnchorPanel({
  eventId,
  initial,
  onChange,
}: {
  eventId: string;
  initial: HumanAnchor[];
  onChange?: (anchors: HumanAnchor[]) => void;
}) {
  const [anchors, setAnchors] = useState<HumanAnchor[]>(initial);
  const [form, setForm] = useState<HumanAnchorInput>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<HumanAnchorInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function publish(next: HumanAnchor[]) {
    setAnchors(next);
    onChange?.(next);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const anchor = await HumanAnchorsApi.add(eventId, form);
      publish([...anchors, anchor]);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add anchor.");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(anchor: HumanAnchor) {
    setEditingId(anchor.id);
    setEditing({
      name: anchor.name,
      role: anchor.role ?? "",
      pronunciation: anchor.pronunciation ?? "",
      bio: anchor.bio ?? "",
      handoffNotes: anchor.handoffNotes ?? "",
      cuePhrases: anchor.cuePhrases ?? "",
    });
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId || !editing.name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const anchor = await HumanAnchorsApi.update(eventId, editingId, editing);
      publish(anchors.map((item) => (item.id === anchor.id ? anchor : item)));
      setEditingId(null);
      setEditing(EMPTY_FORM);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save anchor.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(anchorId: string) {
    setSaving(true);
    setError(null);
    try {
      await HumanAnchorsApi.remove(eventId, anchorId);
      publish(anchors.filter((anchor) => anchor.id !== anchorId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete anchor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={handleAdd} className="grid gap-3 md:grid-cols-2">
        <Field label="Anchor name">
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Sam Lee"
            className="input"
          />
        </Field>
        <Field label="Role / title">
          <input
            value={form.role ?? ""}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            placeholder="Main MC, host, moderator..."
            className="input"
          />
        </Field>
        <Field label="Pronunciation">
          <input
            value={form.pronunciation ?? ""}
            onChange={(e) => setForm({ ...form, pronunciation: e.target.value })}
            placeholder="Optional pronunciation note"
            className="input"
          />
        </Field>
        <Field label="Cue phrases">
          <input
            value={form.cuePhrases ?? ""}
            onChange={(e) => setForm({ ...form, cuePhrases: e.target.value })}
            placeholder="Co-anchor, can you share..."
            className="input"
          />
        </Field>
        <Field label="Short bio / context">
          <textarea
            value={form.bio ?? ""}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            rows={3}
            placeholder="What should the AI know about this anchor?"
            className="input"
          />
        </Field>
        <Field label="Handback notes">
          <textarea
            value={form.handoffNotes ?? ""}
            onChange={(e) => setForm({ ...form, handoffNotes: e.target.value })}
            rows={3}
            placeholder="How should the AI hand back to them?"
            className="input"
          />
        </Field>
        <div className="md:col-span-2">
          <button type="submit" disabled={saving || !form.name.trim()} className="btn btn-primary">
            {saving ? "Saving..." : "+ Add anchor"}
          </button>
        </div>
      </form>

      {error && <p className="text-xs text-live-soft">{error}</p>}

      <div className="grid gap-3 md:grid-cols-2">
        {anchors.map((anchor, index) => (
          <div key={anchor.id} className="rounded-md border border-line bg-base p-4">
            {editingId === anchor.id ? (
              <form onSubmit={handleSaveEdit} className="flex flex-col gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Anchor name">
                    <input
                      value={editing.name}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      className="input"
                    />
                  </Field>
                  <Field label="Role / title">
                    <input
                      value={editing.role ?? ""}
                      onChange={(e) => setEditing({ ...editing, role: e.target.value })}
                      className="input"
                    />
                  </Field>
                  <Field label="Pronunciation">
                    <input
                      value={editing.pronunciation ?? ""}
                      onChange={(e) => setEditing({ ...editing, pronunciation: e.target.value })}
                      className="input"
                    />
                  </Field>
                  <Field label="Cue phrases">
                    <input
                      value={editing.cuePhrases ?? ""}
                      onChange={(e) => setEditing({ ...editing, cuePhrases: e.target.value })}
                      className="input"
                    />
                  </Field>
                </div>
                <Field label="Short bio / context">
                  <textarea
                    value={editing.bio ?? ""}
                    onChange={(e) => setEditing({ ...editing, bio: e.target.value })}
                    rows={3}
                    className="input"
                  />
                </Field>
                <Field label="Handback notes">
                  <textarea
                    value={editing.handoffNotes ?? ""}
                    onChange={(e) => setEditing({ ...editing, handoffNotes: e.target.value })}
                    rows={3}
                    className="input"
                  />
                </Field>
                <div className="flex items-center gap-2">
                  <button type="submit" disabled={saving || !editing.name.trim()} className="btn btn-primary btn-xs">
                    {saving ? "Saving..." : "Save"}
                  </button>
                  <button type="button" onClick={() => setEditingId(null)} className="btn btn-ghost btn-xs">
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex h-full flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-muted">{String(index + 1).padStart(2, "0")}</span>
                      <h3 className="truncate text-base font-semibold">{anchor.name}</h3>
                    </div>
                    {anchor.role && <p className="text-sm text-muted">{anchor.role}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button onClick={() => startEdit(anchor)} className="btn btn-ghost btn-xs">
                      Edit
                    </button>
                    <button
                      onClick={() => void handleRemove(anchor.id)}
                      className="grid h-7 w-7 place-items-center rounded border border-line text-muted transition-colors hover:border-live/50 hover:text-live-soft"
                      aria-label="Delete human anchor"
                      title="Delete"
                    >
                      ✕
                    </button>
                  </div>
                </div>
                <dl className="grid gap-2 text-sm">
                  {anchor.pronunciation && <Detail label="Pronunciation" value={anchor.pronunciation} />}
                  {anchor.cuePhrases && <Detail label="Cue phrases" value={anchor.cuePhrases} />}
                  {anchor.bio && <Detail label="Bio" value={anchor.bio} />}
                  {anchor.handoffNotes && <Detail label="Handback" value={anchor.handoffNotes} />}
                </dl>
              </div>
            )}
          </div>
        ))}
        {anchors.length === 0 && <p className="font-mono text-xs text-muted">No human anchors added yet.</p>}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap text-fg/90">{value}</dd>
    </div>
  );
}
