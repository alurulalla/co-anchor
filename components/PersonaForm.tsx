"use client";

import { useEffect, useState } from "react";
import { PersonaApi, type Persona, type Tone } from "../lib/api";
import { DEFAULT_VOICE } from "../lib/voices";
import VoiceTest from "./VoiceTest";

const TONES: Tone[] = ["formal", "casual", "hype"];

export default function PersonaForm({
  eventId,
  initial,
  onSaved,
}: {
  eventId: string;
  initial: Persona | null;
  onSaved?: (p: Persona) => void;
}) {
  const [anchorName, setAnchorName] = useState(initial?.anchorName ?? "");
  const [voiceId, setVoiceId] = useState(initial?.voiceId ?? DEFAULT_VOICE);
  const [tone, setTone] = useState<Tone>(initial?.tone ?? "casual");
  const [instructions, setInstructions] = useState(initial?.instructions ?? "");
  const [voices, setVoices] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    PersonaApi.voices(eventId)
      .then((nextVoices) => {
        setVoices(nextVoices);
        setVoiceId((current) => (nextVoices.length > 0 && !nextVoices.includes(current) ? nextVoices[0] : current));
      })
      .catch(() => setVoices(["Kajal"]));
  }, [eventId]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    const persona = await PersonaApi.save(eventId, { anchorName, voiceId, tone, instructions });
    setSaving(false);
    setSaved(true);
    onSaved?.(persona);
  }

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field">
          <span className="label">Anchor name</span>
          <input
            value={anchorName}
            onChange={(e) => setAnchorName(e.target.value)}
            required
            placeholder="Aria"
            className="input"
          />
        </div>

        <div className="field">
          <span className="label">Tone</span>
          <select value={tone} onChange={(e) => setTone(e.target.value as Tone)} className="input">
            {TONES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="field">
        <span className="label">Voice</span>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={voiceId}
            onChange={(e) => setVoiceId(e.target.value)}
            className="input max-w-[12rem]"
          >
            {voices.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <VoiceTest eventId={eventId} voiceId={voiceId} />
        </div>
      </div>

      <div className="field">
        <span className="label">Style instructions (optional)</span>
        <textarea
          value={instructions ?? ""}
          onChange={(e) => setInstructions(e.target.value)}
          rows={2}
          placeholder="Warm, upbeat, keep it brief."
          className="input"
        />
      </div>

      <div className="flex items-center gap-3">
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? "Saving…" : "Save persona"}
        </button>
        {saved && <span className="font-mono text-xs text-done">Saved ✓</span>}
      </div>
    </form>
  );
}
