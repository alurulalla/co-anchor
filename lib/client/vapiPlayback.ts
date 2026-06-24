"use client";

import { TTS_PROVIDER, VAPI_VOICES } from "../voices";

type VapiInstance = {
  start: (assistant?: unknown, assistantOverrides?: unknown) => Promise<unknown>;
  stop: () => Promise<void>;
  setMuted: (muted: boolean) => void;
  say: (
    message: string,
    endCallAfterSpoken?: boolean,
    interruptionsEnabled?: boolean,
    interruptAssistantEnabled?: boolean
  ) => void;
  on: (event: string, listener: (...args: unknown[]) => void) => void;
  removeAllListeners: () => void;
};

let activeVapi: VapiInstance | null = null;
let activeVapiMode: "script" | "conversation" | null = null;
let activeScriptVoiceId: string | null = null;
let scriptVapiReady: Promise<VapiInstance> | null = null;
// Debounce finishing on speech-end: Vapi fires speech-end per segment, so a
// mid-line pause shouldn't end playback. Cancelled when speech resumes.
let scriptEndTimer: number | null = null;
const SPEECH_END_GRACE_MS = 1200;

function clearScriptEndTimer() {
  if (scriptEndTimer !== null) {
    window.clearTimeout(scriptEndTimer);
    scriptEndTimer = null;
  }
}
let scriptPending:
  | {
      resolve: () => void;
      reject: (error: Error) => void;
      speechStarted: boolean;
      timeout: number;
      keepAlive: boolean;
    }
  | null = null;

export const isVapiProvider = TTS_PROVIDER === "vapi";

type PublicRuntimeSettings = {
  ttsProvider: string;
  vapiPublicKey: string;
  vapiAssistantId: string;
};

let publicSettingsPromise: Promise<PublicRuntimeSettings> | null = null;

async function getPublicRuntimeSettings(): Promise<PublicRuntimeSettings> {
  if (!publicSettingsPromise) {
    publicSettingsPromise = fetch("/api/settings/public")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Could not load public settings"))))
      .catch(() => ({
        ttsProvider: TTS_PROVIDER,
        vapiPublicKey: process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPI_API_KEY || "",
        vapiAssistantId: process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID || "",
      }));
  }
  return publicSettingsPromise;
}

export async function stopVapiPlayback() {
  clearScriptEndTimer();
  if (!activeVapi) return;
  const vapi = activeVapi;
  activeVapi = null;
  activeVapiMode = null;
  activeScriptVoiceId = null;
  scriptVapiReady = null;
  if (scriptPending) {
    const pending = scriptPending;
    scriptPending = null;
    window.clearTimeout(pending.timeout);
    pending.reject(new Error("Vapi playback stopped."));
  }
  vapi.removeAllListeners();
  await vapi.stop().catch(() => undefined);
}

export async function playVapiLine(
  text: string,
  voiceId: string = VAPI_VOICES[0],
  options: { keepAlive?: boolean; forceInlineAssistant?: boolean } = {}
) {
  const vapi = await ensureScriptVapi(voiceId, options.forceInlineAssistant);

  return new Promise<void>((resolve, reject) => {
    if (scriptPending) {
      window.clearTimeout(scriptPending.timeout);
      scriptPending.reject(new Error("Vapi playback was interrupted."));
    }

    scriptPending = {
      resolve,
      reject,
      speechStarted: false,
      keepAlive: options.keepAlive ?? false,
      timeout: window.setTimeout(() => finishScriptPlayback(new Error("Vapi playback timed out.")), 90000),
    };

    vapi.say(text, false, false, true);
  });
}

async function ensureScriptVapi(voiceId: string, forceInlineAssistant = false): Promise<VapiInstance> {
  const vapiVoiceId = VAPI_VOICES.includes(voiceId) ? voiceId : VAPI_VOICES[0];
  if (
    activeVapi &&
    activeVapiMode === "script" &&
    scriptVapiReady &&
    activeScriptVoiceId === vapiVoiceId &&
    !forceInlineAssistant
  ) {
    return scriptVapiReady;
  }

  const runtimeSettings = await getPublicRuntimeSettings();
  const publicKey = runtimeSettings.vapiPublicKey;
  const assistantId = runtimeSettings.vapiAssistantId;
  if (!publicKey) {
    throw new Error("Add NEXT_PUBLIC_VAPI_PUBLIC_KEY to .env.local and restart the dev server.");
  }

  await stopVapiPlayback();

  const { default: Vapi } = await import("@vapi-ai/web");
  const vapi = new Vapi(publicKey) as VapiInstance;
  activeVapi = vapi;
  activeVapiMode = "script";
  activeScriptVoiceId = vapiVoiceId;

  scriptVapiReady = new Promise<VapiInstance>((resolve, reject) => {
    vapi.on("call-start", () => {
      vapi.setMuted(true);
      resolve(vapi);
    });
    vapi.on("speech-start", () => {
      if (scriptPending) scriptPending.speechStarted = true;
      // More speech is coming — cancel any pending end so we don't cut off.
      clearScriptEndTimer();
    });
    vapi.on("speech-end", () => {
      if (!scriptPending?.speechStarted) return;
      // Wait out the grace window; a fresh speech-start cancels this.
      clearScriptEndTimer();
      scriptEndTimer = window.setTimeout(() => {
        scriptEndTimer = null;
        finishScriptPlayback();
      }, SPEECH_END_GRACE_MS);
    });
    vapi.on("call-end", () => {
      finishScriptPlayback(scriptPending?.speechStarted ? undefined : new Error("Vapi call ended before playback started."));
      activeVapi = null;
      activeVapiMode = null;
      activeScriptVoiceId = null;
      scriptVapiReady = null;
    });
    vapi.on("error", (error) => {
      if (scriptPending?.speechStarted) {
        finishScriptPlayback();
        return;
      }
      finishScriptPlayback(error instanceof Error ? error : new Error("Vapi playback failed."));
    });
    vapi.on("call-start-failed", (event) => {
      const message =
        typeof event === "object" && event && "error" in event ? String(event.error) : "Vapi call failed to start.";
      reject(new Error(message));
    });

    const assistantConfig = !forceInlineAssistant && assistantId ? assistantId : {
      name: "Co-Anchor Rehearsal Preview",
      firstMessage: "",
      firstMessageMode: "assistant-waits-for-user",
      backgroundSound: "off",
      model: {
        provider: "openai",
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content:
              "You are a silent stage playback assistant. Do not improvise; only speak text sent through live call control.",
          },
        ],
      },
      voice: {
        provider: "vapi",
        voiceId: vapiVoiceId,
        version: 2,
      },
      clientMessages: ["status-update", "transcript"],
    };

    void vapi.start(assistantConfig).catch((error) => {
      reject(error instanceof Error ? error : new Error("Vapi playback failed."));
    });
  });

  return scriptVapiReady;
}

function finishScriptPlayback(error?: Error) {
  clearScriptEndTimer();
  if (!scriptPending) return;
  const pending = scriptPending;
  scriptPending = null;
  window.clearTimeout(pending.timeout);
  if (error) {
    pending.reject(error);
    return;
  }
  pending.resolve();
  if (!pending.keepAlive) {
    void stopVapiPlayback();
  }
}

export async function startVapiConversation({
  voiceId = VAPI_VOICES[0],
  variableValues = {},
  onStart,
  onEnd,
  onError,
}: {
  voiceId?: string;
  variableValues?: Record<string, unknown>;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (error: Error) => void;
}) {
  const runtimeSettings = await getPublicRuntimeSettings();
  const publicKey = runtimeSettings.vapiPublicKey;
  const assistantId = runtimeSettings.vapiAssistantId;
  if (!publicKey) {
    throw new Error("Add NEXT_PUBLIC_VAPI_PUBLIC_KEY to .env.local and restart the dev server.");
  }

  await stopVapiPlayback();

  const { default: Vapi } = await import("@vapi-ai/web");
  const vapiVoiceId = VAPI_VOICES.includes(voiceId) ? voiceId : VAPI_VOICES[0];
  const vapi = new Vapi(publicKey) as VapiInstance;
  activeVapi = vapi;
  activeVapiMode = "conversation";

  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    if (activeVapi === vapi) activeVapi = null;
    if (activeVapiMode === "conversation") activeVapiMode = null;
    vapi.removeAllListeners();
    onEnd?.();
  };

  vapi.on("call-start", () => {
    vapi.setMuted(false);
    onStart?.();
  });
  vapi.on("call-end", finish);
  vapi.on("error", (error) => {
    const normalized = error instanceof Error ? error : new Error("Vapi conversation failed.");
    onError?.(normalized);
    finish();
  });
  vapi.on("call-start-failed", (event) => {
    const message =
      typeof event === "object" && event && "error" in event ? String(event.error) : "Vapi call failed to start.";
    onError?.(new Error(message));
    finish();
  });

  const assistantConfig = assistantId || {
    name: "Co-Anchor Conversation",
    firstMessage: "",
    firstMessageMode: "assistant-waits-for-user",
    backgroundSound: "off",
    model: {
      provider: "openai",
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: [
            "You are a live-event AI co-anchor. Answer the anchor briefly, naturally, and only with information from the provided event context when possible.",
            "",
            "Event: {{eventName}}",
            "Event ID: {{eventId}}",
            "Current segment: {{activeSegmentName}}",
            "Human anchors:",
            "{{humanAnchors}}",
            "",
            "If the human anchor asks you to capture, save, queue, or remember a Q&A question, call the capture_qa_question tool with the eventId and question. Then briefly confirm it was captured.",
            "When handing back, choose the most relevant human anchor by segment, role, cue phrase, or handback notes. If unsure, hand back to the main anchor.",
          ].join("\n"),
        },
      ],
    },
    voice: {
      provider: "vapi",
      voiceId: vapiVoiceId,
      version: 2,
    },
    clientMessages: ["status-update", "transcript", "speech-update"],
  };

  const assistantOverrides = {
    firstMessage: "",
    firstMessageMode: "assistant-waits-for-user",
    backgroundSound: "off",
    variableValues,
  };

  await vapi.start(assistantConfig, assistantOverrides).catch((error) => {
    const normalized = error instanceof Error ? error : new Error("Vapi conversation failed.");
    onError?.(normalized);
    finish();
    throw normalized;
  });
}
