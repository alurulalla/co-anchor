"use client";

import { useState } from "react";
import { PersonaApi, playBase64Mp3 } from "../lib/api";
import { isVapiProvider, playVapiLine } from "../lib/client/vapiPlayback";

// Plays a sample for the selected voice.
export default function VoiceTest({ eventId, voiceId }: { eventId: string; voiceId: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleTest() {
    setLoading(true);
    setError(null);
    try {
      if (isVapiProvider) {
        await playVapiLine("Hi, I'm your AI co-anchor. This is how I'll sound on stage today.", voiceId, {
          forceInlineAssistant: true,
        });
      } else {
        const { audio } = await PersonaApi.testVoice(eventId, voiceId);
        playBase64Mp3(audio);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Voice test failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={handleTest} disabled={loading || !voiceId} className="btn btn-ghost btn-xs">
        {loading ? (isVapiProvider ? "Calling…" : "Synthesizing…") : "▸ Test voice"}
      </button>
      {error && <span className="text-xs text-live-soft">{error}</span>}
    </div>
  );
}
