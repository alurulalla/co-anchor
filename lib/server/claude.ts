import Anthropic from "@anthropic-ai/sdk";
import { getAppSettings } from "./settings";

// Claude line generation (Phase 2) and recap (Phase 5). Server-only.
// The project stack specifies Claude Sonnet; claude-sonnet-4-6 is the current
// Sonnet model id.
export const CLAUDE_MODEL = "claude-sonnet-4-6";

export interface GenerateLineInput {
  eventName: string;
  eventType: string;
  anchorName: string;
  tone: string;
  segmentName: string;
  prevSegmentName?: string | null;
  bio?: string | null;
  humanAnchors?: string | null;
}

const SYSTEM_PROMPT = `You are a script writer for live tech events.
Generate a single natural spoken line for an AI co-anchor.

Rules:
- One paragraph maximum
- Conversational, not robotic
- End by handing back to human anchor or introducing next speaker
- Do not use filler phrases like "Certainly!" or "Absolutely!"

Return only the spoken line. No preamble.`;

export async function generateLine(input: GenerateLineInput): Promise<string> {
  const { client, model } = await getAnthropicClient();

  const context = [
    `- Event: ${input.eventName} (${input.eventType})`,
    `- Anchor persona: ${input.anchorName}, tone: ${input.tone}`,
    `- Current segment: ${input.segmentName}`,
    input.prevSegmentName ? `- Previous segment: ${input.prevSegmentName}` : null,
    input.humanAnchors ? `- Human anchors / MCs:\n${input.humanAnchors}` : null,
    input.bio ? `- Speaker bio (if relevant): ${input.bio}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const message = await client.messages.create({
    model,
    max_tokens: 400,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: `Context:\n${context}` }],
  });

  return message.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

export interface RecapInput {
  eventName: string;
  eventType: string;
  segments: string[];
  transcript: string;
}

export interface RecapResult {
  announcements: string;
  speakers: string;
  qaSummary: string;
  highlights: string;
}

const RECAP_SYSTEM = `You summarize a live event transcript for the organizer.
Return ONLY a JSON object (no markdown, no backticks) with exactly these keys:
"announcements", "speakers", "qaSummary", "highlights".
Each value is a concise plain-text string. Use "- " bullets and newlines inside
a value; do not use markdown headers. If the transcript lacks information for a
section, return a short note like "No announcements captured." for that key.`;

// Generates a structured post-event recap from the transcript (Phase 5).
export async function generateRecap(input: RecapInput): Promise<RecapResult> {
  const { client, model } = await getAnthropicClient();

  const user = [
    `Event: ${input.eventName} (${input.eventType})`,
    `Segments:`,
    ...input.segments.map((s, i) => `  ${i + 1}. ${s}`),
    ``,
    `Transcript:`,
    input.transcript || "(no transcript was captured for this event)",
  ].join("\n");

  const message = await client.messages.create({
    model,
    max_tokens: 1500,
    system: RECAP_SYSTEM,
    messages: [{ role: "user", content: user }],
  });

  const text = message.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();

  // Strip accidental code fences, then parse JSON.
  const json = text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    const p = JSON.parse(json) as Partial<RecapResult>;
    return {
      announcements: p.announcements ?? "",
      speakers: p.speakers ?? "",
      qaSummary: p.qaSummary ?? "",
      highlights: p.highlights ?? "",
    };
  } catch {
    // If Claude didn't return clean JSON, keep the text so nothing is lost.
    return { announcements: text, speakers: "", qaSummary: "", highlights: "" };
  }
}

async function getAnthropicClient() {
  const settings = await getAppSettings();
  const apiKey = settings.anthropicApiKey;
  if (!apiKey) throw new Error("Anthropic API key is not set");
  return {
    client: new Anthropic({ apiKey }),
    model: settings.claudeModel || CLAUDE_MODEL,
  };
}
