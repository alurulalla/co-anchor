import { supabase } from "./supabase/client";
import { VOICES, DEFAULT_VOICE } from "./voices";

// Data layer. Reads/writes go straight to Supabase (Postgres) via supabase-js;
// the two secret-keyed operations (Claude line-gen, Polly) go through Next.js
// route handlers. The exported surface is unchanged from the Express era, so
// pages/components don't care which backend is underneath.

export type EventType = "hackathon" | "demo" | "allhands" | "meetup";
export type EventStatus = "draft" | "ready" | "live" | "completed";

export interface Event {
  id: string;
  name: string;
  type: EventType;
  status: EventStatus;
  expectedDuration: number | null;
  eventDate: string | null;
  createdAt: string;
}

export interface CreateEventInput {
  name: string;
  type: EventType;
  expectedDuration?: number | null;
  eventDate?: string | null;
}

export type Tone = "formal" | "casual" | "hype";
export type Speaker = "ai" | "human";
export type ContextType = "presenter" | "file" | "brief" | "theme" | "bio" | "note";

export interface Persona {
  id: string;
  eventId: string;
  anchorName: string;
  voiceId: string;
  tone: Tone;
  instructions: string | null;
}

export interface Segment {
  id: string;
  eventId: string;
  orderIndex: number;
  name: string;
  firstSpeaker: Speaker;
  durationBudget: number | null;
  aiLine: string | null;
  status: string;
}

export interface ContextItem {
  id: string;
  eventId: string;
  type: ContextType;
  content: string;
}

export interface HumanAnchor {
  id: string;
  eventId: string;
  orderIndex: number;
  name: string;
  role: string | null;
  pronunciation: string | null;
  bio: string | null;
  handoffNotes: string | null;
  cuePhrases: string | null;
  createdAt: string;
}

export interface EventBrainDocument {
  id: string;
  eventId: string;
  title: string;
  type: ContextType;
  source: string;
  content: string;
  createdAt: string;
}

export interface EventDetail extends Event {
  persona: Persona | null;
  segments: Segment[];
  contextItems: ContextItem[];
  humanAnchors: HumanAnchor[];
}

export interface RehearsalPlaylist {
  voiceId: string;
  anchorName: string;
  playlist: { segmentId: string; name: string; line: string }[];
}

// Throws on a Supabase error so callers' try/catch keeps working.
function unwrap<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) {
    throw new Error((res.error as { message?: string }).message ?? "Supabase error");
  }
  return res.data as T;
}

// Strips undefined keys so partial updates don't null out columns.
function defined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}

export const EventsApi = {
  list: () =>
    supabase
      .from("events")
      .select("*")
      .order("createdAt", { ascending: false })
      .then(unwrap<Event[]>),

  get: async (id: string): Promise<EventDetail> => {
    const [event, persona, segments, contextItems, humanAnchors] = await Promise.all([
      supabase.from("events").select("*").eq("id", id).single().then(unwrap<Event>),
      supabase.from("personas").select("*").eq("eventId", id).maybeSingle().then(unwrap<Persona | null>),
      supabase.from("segments").select("*").eq("eventId", id).order("orderIndex").then(unwrap<Segment[]>),
      supabase.from("context_items").select("*").eq("eventId", id).order("createdAt").then(unwrap<ContextItem[]>),
      supabase.from("human_anchors").select("*").eq("eventId", id).order("orderIndex").then(unwrap<HumanAnchor[]>),
    ]);
    return { ...event, persona, segments, contextItems, humanAnchors };
  },

  create: (input: CreateEventInput) =>
    supabase
      .from("events")
      .insert({
        name: input.name,
        type: input.type,
        expectedDuration: input.expectedDuration ?? null,
        eventDate: input.eventDate ?? null,
      })
      .select("*")
      .single()
      .then(unwrap<Event>),

  update: (id: string, input: Partial<CreateEventInput & { status: EventStatus }>) =>
    supabase.from("events").update(defined(input)).eq("id", id).select("*").single().then(unwrap<Event>),

  remove: (id: string) => supabase.from("events").delete().eq("id", id).then(() => undefined),
};

// Voice list for the active TTS provider (see lib/voices.ts).
export const POLLY_VOICES = VOICES;

export const PersonaApi = {
  get: (id: string) =>
    supabase.from("personas").select("*").eq("eventId", id).single().then(unwrap<Persona>),

  save: (id: string, input: Omit<Persona, "id" | "eventId">) =>
    supabase
      .from("personas")
      .upsert({ eventId: id, ...input }, { onConflict: "eventId" })
      .select("*")
      .single()
      .then(unwrap<Persona>),

  voices: (_id: string) => Promise.resolve(POLLY_VOICES),

  testVoice: async (id: string, voiceId: string, text?: string) => {
    const res = await fetch("/api/persona/test-voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voiceId, text }),
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error ?? "test-voice failed");
    return res.json() as Promise<{ audio: string; format: string }>;
  },
};

export const SegmentsApi = {
  add: async (
    id: string,
    input: Pick<Segment, "name" | "firstSpeaker"> & { durationBudget?: number | null }
  ) => {
    const { count } = await supabase
      .from("segments")
      .select("id", { count: "exact", head: true })
      .eq("eventId", id);
    return supabase
      .from("segments")
      .insert({
        eventId: id,
        orderIndex: count ?? 0,
        name: input.name,
        firstSpeaker: input.firstSpeaker,
        durationBudget: input.durationBudget ?? null,
      })
      .select("*")
      .single()
      .then(unwrap<Segment>);
  },

  update: (_id: string, sid: string, input: Partial<Segment>) =>
    supabase.from("segments").update(defined(input)).eq("id", sid).select("*").single().then(unwrap<Segment>),

  remove: (_id: string, sid: string) =>
    supabase.from("segments").delete().eq("id", sid).then(() => undefined),

  generate: async (_id: string, sid: string) => {
    const res = await fetch(`/api/segments/${sid}/generate`, { method: "POST" });
    if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error ?? "generate failed");
    return res.json() as Promise<Segment>;
  },

  reorder: async (id: string, order: string[]) => {
    await Promise.all(
      order.map((sid, index) => supabase.from("segments").update({ orderIndex: index }).eq("id", sid))
    );
    return supabase
      .from("segments")
      .select("*")
      .eq("eventId", id)
      .order("orderIndex")
      .then(unwrap<Segment[]>);
  },
};

export const ContextApi = {
  list: (id: string) =>
    supabase.from("context_items").select("*").eq("eventId", id).order("createdAt").then(unwrap<ContextItem[]>),

  add: (id: string, type: ContextType, content: string) =>
    supabase
      .from("context_items")
      .insert({ eventId: id, type, content })
      .select("*")
      .single()
      .then(unwrap<ContextItem>),

  remove: (_id: string, cid: string) =>
    supabase.from("context_items").delete().eq("id", cid).then(() => undefined),
};

export type HumanAnchorInput = Pick<HumanAnchor, "name"> &
  Partial<Pick<HumanAnchor, "role" | "pronunciation" | "bio" | "handoffNotes" | "cuePhrases">>;

export const HumanAnchorsApi = {
  list: (id: string) =>
    supabase.from("human_anchors").select("*").eq("eventId", id).order("orderIndex").then(unwrap<HumanAnchor[]>),

  add: async (id: string, input: HumanAnchorInput) => {
    const { count } = await supabase
      .from("human_anchors")
      .select("id", { count: "exact", head: true })
      .eq("eventId", id);

    return supabase
      .from("human_anchors")
      .insert({ eventId: id, orderIndex: count ?? 0, ...normalizeHumanAnchorInput(input) })
      .select("*")
      .single()
      .then(unwrap<HumanAnchor>);
  },

  update: (_id: string, anchorId: string, input: Partial<HumanAnchorInput>) =>
    supabase
      .from("human_anchors")
      .update(defined(normalizeHumanAnchorInput(input)))
      .eq("id", anchorId)
      .select("*")
      .single()
      .then(unwrap<HumanAnchor>),

  remove: (_id: string, anchorId: string) =>
    supabase.from("human_anchors").delete().eq("id", anchorId).then(() => undefined),
};

function normalizeHumanAnchorInput(input: Partial<HumanAnchorInput>) {
  return {
    name: input.name?.trim(),
    role: input.role?.trim() || null,
    pronunciation: input.pronunciation?.trim() || null,
    bio: input.bio?.trim() || null,
    handoffNotes: input.handoffNotes?.trim() || null,
    cuePhrases: input.cuePhrases?.trim() || null,
  };
}

export const EventBrainApi = {
  list: async (id: string) => {
    const res = await fetch(`/api/event-brain/${id}`);
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(payload?.error ?? `event brain list failed (${res.status})`);
    }
    return ((await res.json()) as { documents: EventBrainDocument[] }).documents;
  },

  addText: async (id: string, input: { type: ContextType; title?: string; content: string }) => {
    const form = new FormData();
    form.set("type", input.type);
    if (input.title) form.set("title", input.title);
    form.set("content", input.content);
    const res = await fetch(`/api/event-brain/${id}`, { method: "POST", body: form });
    if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error ?? "event brain ingest failed");
    return ((await res.json()) as { document: EventBrainDocument }).document;
  },

  uploadFile: async (id: string, input: { type: ContextType; title?: string; file: File }) => {
    const form = new FormData();
    form.set("type", input.type);
    if (input.title) form.set("title", input.title);
    form.set("file", input.file);
    const res = await fetch(`/api/event-brain/${id}`, { method: "POST", body: form });
    if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error ?? "event brain upload failed");
    return ((await res.json()) as { document: EventBrainDocument }).document;
  },

  remove: async (id: string, documentId: string) => {
    const res = await fetch(`/api/event-brain/${id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId }),
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error ?? "event brain delete failed");
  },
};

export interface AppSettings {
  anthropicApiKey: string;
  claudeModel: string;
  embeddingProvider: string;
  openaiApiKey: string;
  openrouterApiKey: string;
  embeddingModel: string;
  embeddingDimensions: string;
  ttsProvider: string;
  vapiPublicKey: string;
  vapiAssistantId: string;
  vapiApiKey: string;
  sarvamApiKey: string;
  sarvamModel: string;
  sarvamLanguage: string;
  awsAccessKeyId: string;
  awsSecretAccessKey: string;
  awsRegion: string;
}

export const SettingsApi = {
  get: async () => {
    const res = await fetch(`/api/settings?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error ?? "settings failed");
    return res.json() as Promise<{
      settings: AppSettings;
      configured: Record<keyof AppSettings, boolean>;
      masked: Record<keyof AppSettings, string>;
    }>;
  },

  save: async (settings: Partial<AppSettings>) => {
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error ?? "settings save failed");
  },
};

export const RehearseApi = {
  start: async (id: string): Promise<RehearsalPlaylist> => {
    const [persona, segments] = await Promise.all([
      supabase.from("personas").select("*").eq("eventId", id).maybeSingle().then(unwrap<Persona | null>),
      supabase.from("segments").select("*").eq("eventId", id).order("orderIndex").then(unwrap<Segment[]>),
    ]);
    if (!persona) throw new Error("Set a persona before rehearsing");
    return {
      voiceId: persona.voiceId,
      anchorName: persona.anchorName,
      playlist: segments
        .filter((s) => s.aiLine)
        .map((s) => ({ segmentId: s.id, name: s.name, line: s.aiLine as string })),
    };
  },

  stop: (id: string, markReady: boolean) =>
    supabase
      .from("events")
      .update(markReady ? { status: "ready" } : {})
      .eq("id", id)
      .select("*")
      .single()
      .then(unwrap<Event>),
};

// ---------------- Phase 4 — Live ----------------

export interface Transcript {
  id: string;
  eventId: string;
  segmentId: string | null;
  speaker: Speaker;
  content: string;
  timestamp: string;
}

export type QaStatus = "pending" | "read" | "skipped";

export interface QaQuestion {
  id: string;
  eventId: string;
  question: string;
  source: "manual" | "form";
  status: QaStatus;
  createdAt: string;
}

export const TranscriptApi = {
  list: (id: string) =>
    supabase.from("transcripts").select("*").eq("eventId", id).order("timestamp").then(unwrap<Transcript[]>),

  add: (id: string, speaker: Speaker, content: string, segmentId: string | null = null) =>
    supabase
      .from("transcripts")
      .insert({ eventId: id, speaker, content, segmentId })
      .select("*")
      .single()
      .then(unwrap<Transcript>),
};

export const QaApi = {
  list: (id: string) =>
    supabase.from("qa_questions").select("*").eq("eventId", id).order("createdAt").then(unwrap<QaQuestion[]>),

  add: (id: string, question: string, source: "manual" | "form" = "manual") =>
    supabase
      .from("qa_questions")
      .insert({ eventId: id, question, source, status: "pending" })
      .select("*")
      .single()
      .then(unwrap<QaQuestion>),

  setStatus: (qid: string, status: QaStatus) =>
    supabase.from("qa_questions").update({ status }).eq("id", qid).select("*").single().then(unwrap<QaQuestion>),

  remove: (qid: string) => supabase.from("qa_questions").delete().eq("id", qid).then(() => undefined),
};

// ---------------- Phase 5 — Post-Event ----------------

export interface Recap {
  id: string;
  eventId: string;
  announcements: string | null;
  speakers: string | null;
  qaSummary: string | null;
  highlights: string | null;
  generatedAt: string;
}

export const RecapApi = {
  get: (id: string) =>
    supabase.from("recaps").select("*").eq("eventId", id).maybeSingle().then(unwrap<Recap | null>),

  generate: async (id: string) => {
    const res = await fetch(`/api/recap/${id}`, { method: "POST" });
    if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error ?? "recap failed");
    return res.json() as Promise<Recap>;
  },
};

// Plays base64-encoded MP3 (from Polly) in the browser.
export function playBase64Mp3(audio: string): HTMLAudioElement {
  const el = new Audio(`data:audio/mpeg;base64,${audio}`);
  void el.play();
  return el;
}
