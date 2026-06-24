import { supabaseAdmin } from "../supabase/admin";
import type { ContextType } from "../api";
import { getAppSettings } from "./settings";

const MAX_CHARS_PER_CHUNK = 1200;
const CHUNK_OVERLAP = 180;

export interface EventBrainDocument {
  id: string;
  eventId: string;
  title: string;
  type: ContextType;
  source: string;
  content: string;
  createdAt: string;
}

export interface EventBrainMatch {
  id: string;
  documentId: string;
  title: string;
  type: ContextType;
  content: string;
  similarity: number;
}

export async function ingestEventBrainDocument(input: {
  eventId: string;
  title: string;
  type: ContextType;
  source: string;
  content: string;
}): Promise<EventBrainDocument> {
  const content = normalizeText(input.content);
  if (!content) throw new Error("No readable text found in this document.");

  const { data: document, error } = await supabaseAdmin
    .from("event_brain_documents")
    .insert({
      eventId: input.eventId,
      title: input.title,
      type: input.type,
      source: input.source,
      content,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  const chunks = chunkText(content);
  const embeddings = await embedTexts(chunks);

  const { error: chunkError } = await supabaseAdmin.from("event_brain_chunks").insert(
    chunks.map((chunk, index) => ({
      eventId: input.eventId,
      documentId: document.id,
      chunkIndex: index,
      content: chunk,
      embedding: embeddings[index],
    }))
  );

  if (chunkError) throw new Error(chunkError.message);
  return document as EventBrainDocument;
}

export async function listEventBrainDocuments(eventId: string): Promise<EventBrainDocument[]> {
  const { data, error } = await supabaseAdmin
    .from("event_brain_documents")
    .select("*")
    .eq("eventId", eventId)
    .order("createdAt", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as EventBrainDocument[];
}

export async function deleteEventBrainDocument(eventId: string, documentId: string) {
  const { error } = await supabaseAdmin
    .from("event_brain_documents")
    .delete()
    .eq("eventId", eventId)
    .eq("id", documentId);

  if (error) throw new Error(error.message);
}

export async function searchEventBrain(input: {
  eventId: string;
  query: string;
  limit?: number;
}): Promise<EventBrainMatch[]> {
  const [embedding] = await embedTexts([input.query]);
  const { data, error } = await supabaseAdmin.rpc("match_event_brain_chunks", {
    query_embedding: embedding,
    match_event_id: input.eventId,
    match_count: input.limit ?? 6,
  });

  if (error) throw new Error(error.message);
  return (data ?? []) as EventBrainMatch[];
}

function normalizeText(text: string): string {
  return text.replace(/\r/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function chunkText(text: string): string[] {
  const normalized = normalizeText(text);
  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    const hardEnd = Math.min(start + MAX_CHARS_PER_CHUNK, normalized.length);
    const slice = normalized.slice(start, hardEnd);
    const breakAt = Math.max(slice.lastIndexOf("\n\n"), slice.lastIndexOf(". "), slice.lastIndexOf("\n"));
    const end = hardEnd < normalized.length && breakAt > 400 ? start + breakAt + 1 : hardEnd;
    const chunk = normalized.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= normalized.length) break;
    start = Math.max(0, end - CHUNK_OVERLAP);
  }

  return chunks.length ? chunks : [normalized];
}

async function embedTexts(texts: string[]): Promise<number[][]> {
  const settings = await getAppSettings();
  const provider = settings.embeddingProvider || "openai";
  const model = normalizeEmbeddingModel(
    provider,
    settings.embeddingModel || (provider === "openrouter" ? "openai/text-embedding-3-small" : "text-embedding-3-small")
  );
  const dimensions = Number(settings.embeddingDimensions || "1536");
  if (dimensions !== 1536) {
    throw new Error("The current Supabase vector table is configured for 1536 dimensions.");
  }

  const key = provider === "openrouter" ? settings.openrouterApiKey : settings.openaiApiKey;
  if (!key) throw new Error(`${provider === "openrouter" ? "OpenRouter" : "OpenAI"} API key is required for Event Brain embeddings.`);
  const endpoint =
    provider === "openrouter" ? "https://openrouter.ai/api/v1/embeddings" : "https://api.openai.com/v1/embeddings";

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(provider === "openrouter"
        ? {
            "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
            "X-Title": "Co-Anchor AI",
          }
        : {}),
    },
    body: JSON.stringify({
      model,
      input: texts,
      dimensions,
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`${provider} embeddings failed (${res.status}): ${detail.slice(0, 240)}`);
  }

  const data = (await res.json()) as { data?: { embedding: number[] }[] };
  const embeddings = data.data?.map((item) => item.embedding) ?? [];
  if (embeddings.length !== texts.length) throw new Error(`${provider} returned an unexpected embeddings response.`);
  return embeddings;
}

function normalizeEmbeddingModel(provider: string, model: string): string {
  if (provider === "openrouter" && !model.includes("/")) return `openai/${model}`;
  return model;
}
