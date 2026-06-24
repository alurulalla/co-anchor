"use client";

import { useEffect, useRef, useState } from "react";
import {
  EventsApi,
  SegmentsApi,
  TranscriptApi,
  QaApi,
  PersonaApi,
  playBase64Mp3,
  type EventDetail,
  type Segment,
  type Transcript,
  type QaQuestion,
} from "../../../../lib/api";
import {
  isVapiProvider,
  playVapiLine,
  startVapiConversation,
  stopVapiPlayback,
} from "../../../../lib/client/vapiPlayback";
import { DEFAULT_VOICE } from "../../../../lib/voices";
import EventTabs from "../../../../components/ui/EventTabs";
import StatusPill from "../../../../components/ui/StatusPill";
import Panel from "../../../../components/ui/Panel";
import SegmentTimer from "../../../../components/live/SegmentTimer";
import SegmentProgress from "../../../../components/live/SegmentProgress";
import AgentStatus, { type AgentState } from "../../../../components/live/AgentStatus";
import CueControls from "../../../../components/live/CueControls";
import LiveTranscript from "../../../../components/live/LiveTranscript";
import QAQueue from "../../../../components/live/QAQueue";

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal?: boolean;
      [index: number]: { transcript: string };
    };
  };
}

const TIME_GRACE_SECONDS = 30;

export default function LivePage({ params }: { params: { id: string } }) {
  const id = params.id;
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [transcripts, setTranscripts] = useState<Transcript[]>([]);
  const [qa, setQa] = useState<QaQuestion[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [agent, setAgent] = useState<AgentState>("silent");
  const [muted, setMuted] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [voiceId, setVoiceId] = useState(DEFAULT_VOICE);
  const [voiceErr, setVoiceErr] = useState<string | null>(null);
  const [wakeListening, setWakeListening] = useState(false);
  const [wakeSupported, setWakeSupported] = useState(true);
  const [wakeHeard, setWakeHeard] = useState<string | null>(null);
  const [wakeErr, setWakeErr] = useState<string | null>(null);
  const [vapiConversation, setVapiConversation] = useState(false);
  const [vapiConversationErr, setVapiConversationErr] = useState<string | null>(null);
  const lastLine = useRef<string | null>(null);
  const speakTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speechRun = useRef(0);
  const timeWarningTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timeWarnedSegments = useRef<Set<string>>(new Set());
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeTriggeredAt = useRef(0);
  const wakeListeningRef = useRef(false);
  const isLiveRef = useRef(false);
  const mutedRef = useRef(false);
  const agentRef = useRef<AgentState>("silent");
  const handleCueRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    Promise.all([EventsApi.get(id), TranscriptApi.list(id), QaApi.list(id)])
      .then(([e, t, q]) => {
        setEvent(e);
        setSegments(e.status === "completed" ? e.segments.map((s) => ({ ...s, status: "done" })) : e.segments);
        setTranscripts(t);
        setQa(q);
        if (e.persona?.voiceId) setVoiceId(e.persona.voiceId);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load event."));
  }, [id]);

  useEffect(() => {
    if (event?.status !== "completed") return;
    const stale = segments.filter((s) => s.status !== "done");
    if (stale.length === 0) return;
    setSegments((prev) => prev.map((s) => ({ ...s, status: "done" })));
    void Promise.all(stale.map((s) => Promise.resolve(SegmentsApi.update(id, s.id, { status: "done" })).catch(() => null)));
  }, [event?.status, id, segments]);

  useEffect(() => {
    return () => {
      if (timeWarningTimer.current) clearTimeout(timeWarningTimer.current);
      stopBrowserVoice(false);
      stopWakeRecognition();
    };
  }, []);

  const isLive = event?.status === "live";
  const progressSegments =
    event?.status === "completed" ? segments.map((segment) => ({ ...segment, status: "done" })) : segments;
  const activeSegment = segments.find((s) => s.status === "active") ?? null;

  useEffect(() => {
    wakeListeningRef.current = wakeListening;
    isLiveRef.current = isLive;
    mutedRef.current = muted;
    agentRef.current = agent;
  }, [wakeListening, isLive, muted, agent]);

  useEffect(() => {
    handleCueRef.current = () => {
      void handleCue();
    };
  });

  useEffect(() => {
    if (!wakeListening) {
      stopWakeRecognition();
      return;
    }

    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      setWakeSupported(false);
      setWakeListening(false);
      setWakeErr("This browser does not support speech recognition.");
      return;
    }

    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-IN";
    recognition.onresult = (ev) => {
      const transcript = collectTranscript(ev);
      if (!transcript) return;
      setWakeHeard(transcript);
      if (shouldTriggerWake(transcript, event)) {
        triggerWakeCue(transcript);
      }
    };
    recognition.onerror = (ev) => {
      if (ev.error === "no-speech") return;
      setWakeErr(ev.error ? `Mic listener error: ${ev.error}` : "Mic listener error.");
    };
    recognition.onend = () => {
      if (wakeListeningRef.current) {
        window.setTimeout(() => recognition.start(), 250);
      }
    };

    setWakeErr(null);
    try {
      recognition.start();
    } catch {
      setWakeErr("Could not start mic listener.");
    }

    return () => {
      recognition.onend = null;
      recognition.stop();
      if (recognitionRef.current === recognition) recognitionRef.current = null;
    };
  }, [wakeListening, event]);

  useEffect(() => {
    if (timeWarningTimer.current) clearTimeout(timeWarningTimer.current);
    if (!isLive || !activeSegment?.durationBudget || timeWarnedSegments.current.has(activeSegment.id)) return;

    const warnAfterMs = (activeSegment.durationBudget * 60 + TIME_GRACE_SECONDS) * 1000;
    timeWarningTimer.current = setTimeout(() => {
      if (timeWarnedSegments.current.has(activeSegment.id)) return;
      timeWarnedSegments.current.add(activeSegment.id);
      void speakTimeWarning(activeSegment);
    }, warnAfterMs);

    return () => {
      if (timeWarningTimer.current) clearTimeout(timeWarningTimer.current);
    };
  }, [isLive, activeSegment?.id, activeSegment?.durationBudget]);

  async function speak(content: string) {
    if (muted) return;
    const run = ++speechRun.current;
    stopLocalAudio();
    lastLine.current = content;
    setAgent("speaking");
    if (speakTimer.current) clearTimeout(speakTimer.current);

    await TranscriptApi.add(id, "ai", content, activeSegment?.id ?? null);
    if (voiceOn) {
      try {
        if (isVapiProvider) {
          await playVapiLine(content, voiceId, { keepAlive: true });
          if (speechRun.current === run) setAgent("silent");
        } else {
          const { audio } = await PersonaApi.testVoice(id, voiceId, content);
          const el = playBase64Mp3(audio);
          audioRef.current = el;
          el.onended = () => {
            if (audioRef.current === el) {
              audioRef.current = null;
              setAgent("silent");
            }
          };
        }
        setVoiceErr(null);
      } catch (err) {
        if (speechRun.current === run) {
          setVoiceErr(err instanceof Error ? err.message : "Voice playback failed.");
          setAgent("silent");
        }
      }
    }
    if (!voiceOn) {
      speakTimer.current = setTimeout(() => setAgent((a) => (a === "speaking" ? "silent" : a)), 3500);
    }
  }

  async function speakTimeWarning(segment: Segment) {
    const minutes = segment.durationBudget ?? 0;
    const line = minutes
      ? `Quick time check: we have gone past the ${minutes} minute mark for ${segment.name}. Let's wrap this up and move ahead.`
      : `Quick time check: let's wrap this up and move ahead.`;
    await speak(line);
  }

  function stopLocalAudio() {
    if (!audioRef.current) return;
    audioRef.current.pause();
    audioRef.current.src = "";
    audioRef.current = null;
  }

  function stopBrowserVoice(updateAgent = true) {
    speechRun.current += 1;
    if (speakTimer.current) clearTimeout(speakTimer.current);
    stopLocalAudio();
    void stopVapiPlayback();
    setVapiConversation(false);
    setVoiceErr(null);
    if (updateAgent) setAgent("silent");
  }

  function stopWakeRecognition() {
    if (!recognitionRef.current) return;
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    recognition.onend = null;
    recognition.stop();
  }

  function triggerWakeCue(transcript: string) {
    const now = Date.now();
    if (!isLiveRef.current || mutedRef.current || agentRef.current === "speaking") return;
    if (now - wakeTriggeredAt.current < 5000) return;
    wakeTriggeredAt.current = now;
    setWakeHeard(`Triggered: ${transcript}`);
    handleCueRef.current();
  }

  async function persistStatuses(next: Segment[]) {
    setSegments(next);
    await Promise.all(
      next.map((s) => Promise.resolve(SegmentsApi.update(id, s.id, { status: s.status })).catch(() => null))
    );
  }

  async function setActive(segId: string) {
    if (timeWarningTimer.current) clearTimeout(timeWarningTimer.current);
    const idx = segments.findIndex((s) => s.id === segId);
    const next = segments.map((s, i) => ({
      ...s,
      status: i < idx ? "done" : i === idx ? "active" : "pending",
    }));
    await persistStatuses(next);
  }

  async function advance() {
    const idx = segments.findIndex((s) => s.status === "active");
    const nextIdx = idx < 0 ? 0 : idx + 1;
    if (nextIdx >= segments.length) {
      await completeEvent();
      return;
    }
    await setActive(segments[nextIdx].id);
    const line = segments[nextIdx].aiLine;
    if (line) await speak(line);
  }

  // --- Operator controls ---
  async function handleCue() {
    const line = activeSegment?.aiLine;
    if (line) await speak(line);
    else await speak("Let's keep things moving.");
  }
  function handleMute() {
    setMuted((m) => {
      const nowMuted = !m;
      if (nowMuted) stopBrowserVoice(false);
      setAgent(nowMuted ? "muted" : "silent");
      return nowMuted;
    });
  }
  function handleStop() {
    stopBrowserVoice();
  }
  async function handleVapiConversation() {
    if (vapiConversation) {
      stopBrowserVoice();
      return;
    }

    setWakeListening(false);
    stopBrowserVoice(false);
    setVapiConversationErr(null);
    try {
      await startVapiConversation({
        voiceId,
        variableValues: buildVapiVariableValues(event, activeSegment, segments),
        onStart: () => {
          setVapiConversation(true);
          setAgent("silent");
        },
        onEnd: () => {
          setVapiConversation(false);
          setAgent("silent");
        },
        onError: (err) => {
          setVapiConversationErr(err.message);
        },
      });
    } catch (err) {
      setVapiConversation(false);
      setVapiConversationErr(err instanceof Error ? err.message : "Could not start Vapi conversation.");
    }
  }
  async function handleHold() {
    await speak("Give us just a moment — we'll be right back.");
  }
  async function handleRepeat() {
    if (lastLine.current) await speak(lastLine.current);
  }
  async function handleInject(line: string) {
    await speak(line);
  }
  async function handleReadQuestion(q: QaQuestion) {
    await speak(`Here's a question from the audience: ${q.question}`);
  }

  async function goLive() {
    const updated = await EventsApi.update(id, { status: "live" });
    setEvent((e) => (e ? { ...e, status: updated.status } : e));
    if (!activeSegment && segments[0]) await setActive(segments[0].id);
  }
  async function endEvent() {
    if (!confirm("End the event?")) return;
    await completeEvent();
  }

  async function completeEvent() {
    handleStop();
    setWakeListening(false);
    if (timeWarningTimer.current) clearTimeout(timeWarningTimer.current);
    const completedSegments = segments.map((segment) => ({ ...segment, status: "done" }));
    setSegments(completedSegments);
    const updated = await EventsApi.update(id, { status: "completed" });
    await Promise.all(
      completedSegments.map((segment) =>
        Promise.resolve(SegmentsApi.update(id, segment.id, { status: segment.status })).catch(() => null)
      )
    );
    setEvent((e) => (e ? { ...e, status: updated.status } : e));
    setAgent("silent");
  }

  if (error) return <p className="text-live-soft">{error}</p>;
  if (!event) return <p className="font-mono text-sm text-muted">Loading console…</p>;

  return (
    <div className="flex flex-col gap-6">
      <EventTabs id={id} active="live" />

      {/* Master bar */}
      <div className="panel flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex items-center gap-3">
          <StatusPill status={event.status} />
          <div>
            <h1 className="text-xl font-bold tracking-tight">{event.name}</h1>
            <p className="font-mono text-[11px] text-muted">
              {activeSegment ? activeSegment.name : "No active segment"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              setVoiceErr(null);
              setVoiceOn((v) => !v);
            }}
            className="btn btn-ghost btn-xs"
            title="When on, Trigger AI/Next/Inject speaks scripted lines through this browser"
          >
            {voiceOn ? "🔊 Script Voice" : "🔇 Script Muted"}
          </button>
          <button
            onClick={() => setWakeListening((v) => !v)}
            className={`btn btn-ghost btn-xs ${wakeListening ? "border-done/40 text-done" : ""}`}
            disabled={!wakeSupported || event.status === "completed" || vapiConversation}
            title="Listen only for the co-anchor name, then trigger the scripted AI cue"
          >
            {wakeListening ? "🎙 Wake Listen" : "🎙 Wake Off"}
          </button>
          {isVapiProvider && (
            <button
              onClick={handleVapiConversation}
              className={`btn btn-ghost btn-xs ${vapiConversation ? "border-live/40 text-live-soft" : ""}`}
              disabled={event.status === "completed"}
              title="Open a live Vapi conversation. Keep this on only while you want the assistant listening and answering."
            >
              {vapiConversation ? "☎ End Talk" : "☎ Talk Mode"}
            </button>
          )}
          <SegmentTimer active={isLive ? activeSegment : null} />
          {isLive ? (
            <button onClick={endEvent} className="btn btn-danger">
              ■ End Event
            </button>
          ) : (
            <button onClick={goLive} className="btn btn-live" disabled={event.status === "completed"}>
              ● Go Live
            </button>
          )}
        </div>
      </div>

      {voiceErr && (
        <div className="panel border-ready/40 p-3 text-sm text-ready">
          Voice playback failed: {voiceErr}
        </div>
      )}

      {wakeErr && (
        <div className="panel border-live/40 p-3 text-sm text-live-soft">{wakeErr}</div>
      )}

      {vapiConversationErr && (
        <div className="panel border-live/40 p-3 text-sm text-live-soft">{vapiConversationErr}</div>
      )}

      <Panel
        title="Console"
        action={<AgentStatus status={agent} humanSpeaking={wakeListening || vapiConversation} />}
      >
        <CueControls
          muted={muted}
          disabled={!isLive}
          onCue={handleCue}
          onNext={advance}
          onMute={handleMute}
          onStop={handleStop}
          onHold={handleHold}
          onRepeat={handleRepeat}
          onInject={handleInject}
        />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Panel title="Live Transcript">
            <LiveTranscript eventId={id} initial={transcripts} />
          </Panel>
        </div>
        <div className="flex flex-col gap-6">
          <Panel title="Progress">
            <SegmentProgress
              segments={progressSegments}
              disabled={!isLive}
              onSetActive={setActive}
              onAdvance={advance}
            />
          </Panel>
          <Panel title="Q&amp;A">
            <QAQueue eventId={id} initial={qa} onRead={handleReadQuestion} />
          </Panel>
        </div>
      </div>

      {!isLive && event.status !== "completed" && (
        <p className="text-center font-mono text-[11px] text-muted">
          Controls unlock when you go live. Transcript &amp; Q&amp;A stay in sync in real time.
        </p>
      )}
    </div>
  );
}

function getSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as typeof window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function collectTranscript(ev: SpeechRecognitionEventLike): string {
  let transcript = "";
  for (let i = 0; i < ev.results.length; i += 1) {
    transcript += ` ${ev.results[i][0]?.transcript ?? ""}`;
  }
  return transcript.trim().toLowerCase();
}

function shouldTriggerWake(transcript: string, event: EventDetail | null): boolean {
  const normalized = transcript.toLowerCase();
  const cuePhrases = (event?.humanAnchors ?? []).flatMap((anchor) =>
    (anchor.cuePhrases ?? "")
      .split(/[\n,]/)
      .map((cue) => cue.trim())
      .filter(Boolean)
  );
  const names = [event?.persona?.anchorName ?? "", "co anchor", "co-anchor", "coanchor", ...cuePhrases]
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);

  return names.some((name) => new RegExp(`\\b${escapeRegExp(name)}\\b`, "i").test(normalized));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildVapiVariableValues(
  event: EventDetail | null,
  activeSegment: Segment | null,
  segments: Segment[]
): Record<string, unknown> {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return {
    eventName: event?.name ?? "",
    eventId: event?.id ?? "",
    eventType: event?.type ?? "",
    coAnchorName: event?.persona?.anchorName ?? "",
    tone: event?.persona?.tone ?? "",
    personaInstructions: event?.persona?.instructions ?? "",
    activeSegmentName: activeSegment?.name ?? "",
    activeSegmentLine: activeSegment?.aiLine ?? "",
    humanAnchors: (event?.humanAnchors ?? [])
      .map((anchor, index) =>
        [
          `${index + 1}. ${anchor.name}${anchor.role ? ` (${anchor.role})` : ""}`,
          anchor.pronunciation ? `Pronunciation: ${anchor.pronunciation}` : null,
          anchor.bio ? `Context: ${anchor.bio}` : null,
          anchor.handoffNotes ? `Handback: ${anchor.handoffNotes}` : null,
          anchor.cuePhrases ? `Cue phrases: ${anchor.cuePhrases}` : null,
        ]
          .filter(Boolean)
          .join("\n")
      )
      .join("\n\n"),
    runOfShow: segments
      .map((segment, index) => `${index + 1}. ${segment.name}${segment.aiLine ? ` — ${segment.aiLine}` : ""}`)
      .join("\n"),
    presenters: (event?.contextItems ?? [])
      .filter((item) => item.type === "presenter" || item.type === "bio")
      .map((item) => item.content)
      .join("\n\n"),
    eventBrain: (event?.contextItems ?? [])
      .map((item) => `[${item.type}]\n${item.content}`)
      .join("\n\n"),
    eventBrainSearchUrl: event ? `${origin}/api/event-brain/${event.id}/search` : "",
    qaCaptureUrl: event ? `${origin}/api/vapi/tools/qa?eventId=${event.id}` : "",
    stageDirection:
      "You are speaking live on stage. Keep answers short, confident, event-appropriate, and hand back to the human anchor.",
  };
}
