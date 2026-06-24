"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RehearseApi, PersonaApi, playBase64Mp3, type RehearsalPlaylist } from "../../../../lib/api";
import { isVapiProvider, playVapiLine, stopVapiPlayback } from "../../../../lib/client/vapiPlayback";
import EventTabs from "../../../../components/ui/EventTabs";

export default function RehearsePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [data, setData] = useState<RehearsalPlaylist | null>(null);
  const [current, setCurrent] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    RehearseApi.start(params.id)
      .then(setData)
      .catch(() => setError("Could not start rehearsal. Set a persona on the Setup tab first."));
  }, [params.id]);

  useEffect(() => {
    return () => {
      void stopVapiPlayback();
      if (!audioRef.current) return;
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    };
  }, []);

  async function playLine(index: number) {
    if (!data) return;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    setCurrent(index);
    setPlaying(true);
    setError(null);
    try {
      if (isVapiProvider) {
        await playVapiLine(data.playlist[index].line, data.voiceId);
        setPlaying(false);
        return;
      }
      const { audio } = await PersonaApi.testVoice(params.id, data.voiceId, data.playlist[index].line);
      const el = playBase64Mp3(audio);
      audioRef.current = el;
      el.onended = () => {
        if (audioRef.current === el) {
          audioRef.current = null;
          setPlaying(false);
        }
      };
      el.onerror = () => {
        if (audioRef.current === el) {
          audioRef.current = null;
          setError("Playback stopped before the line finished. Please try again.");
          setPlaying(false);
        }
      };
    } catch {
      setError("Playback failed. Check that the configured TTS provider is available.");
      setPlaying(false);
    }
  }

  async function handleMarkReady() {
    await RehearseApi.stop(params.id, true);
    router.push(`/events/${params.id}/live`);
  }

  if (error && !data) return <p className="text-live-soft">{error}</p>;
  if (!data) return <p className="font-mono text-sm text-muted">Loading playlist…</p>;

  return (
    <div className="flex flex-col gap-6">
      <EventTabs id={params.id} active="rehearse" />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="pill border-ready/40 bg-ready/10 text-ready">
            <span className="led bg-ready" />
            Dry Run
          </span>
          <h1 className="text-2xl font-bold tracking-tight">{data.anchorName}</h1>
        </div>
        <button onClick={handleMarkReady} className="btn btn-ready">
          ✓ Mark Ready → Live
        </button>
      </div>

      {data.playlist.length === 0 && (
        <div className="panel p-8 text-center text-sm text-muted">
          No AI lines yet. Add segments and generate lines on the Setup tab.
        </div>
      )}

      {error && (
        <div className="panel border-live/40 p-3 text-sm text-live-soft">{error}</div>
      )}

      <ol className="flex flex-col gap-3">
        {data.playlist.map((item, i) => (
          <li
            key={item.segmentId}
            className={`panel transition-colors ${
              current === i ? "border-accent shadow-glow" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px] text-muted">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="font-medium">{item.name}</span>
              </div>
              <button
                onClick={() => playLine(i)}
                disabled={playing}
                className="btn btn-ghost btn-xs"
              >
                {playing && current === i ? "▶ Playing…" : "▶ Play"}
              </button>
            </div>
            <p className="border-t border-line px-4 py-3 text-sm text-fg/85">{item.line}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
