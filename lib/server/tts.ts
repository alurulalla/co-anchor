import { TTS_PROVIDER } from "../voices";
import { synthesize as synthesizePolly } from "./polly";
import { synthesizeSarvam } from "./sarvam";

// Unified TTS entry point. Switch providers with NEXT_PUBLIC_TTS_PROVIDER
// (polly | sarvam). Both return base64 MP3.
export async function synthesize(text: string, voiceId: string): Promise<string> {
  if (TTS_PROVIDER === "vapi") {
    throw new Error("Vapi playback uses the browser Web SDK, not the MP3 synthesis route");
  }

  const chunks = splitForTts(text, maxCharsPerRequest());
  const audios: string[] = [];

  for (const chunk of chunks) {
    audios.push(await synthesizeChunk(chunk, voiceId));
  }

  if (audios.length === 1) return audios[0];
  return Buffer.concat(audios.map((audio) => Buffer.from(audio, "base64"))).toString("base64");
}

function synthesizeChunk(text: string, voiceId: string): Promise<string> {
  if (TTS_PROVIDER === "sarvam") return synthesizeSarvam(text, voiceId);
  return synthesizePolly(text, voiceId);
}

function maxCharsPerRequest(): number {
  if (TTS_PROVIDER !== "sarvam") return 2800;
  const model = (process.env.SARVAM_MODEL || "bulbul:v2").toLowerCase();
  return model.includes("v3") ? 2400 : 1400;
}

function splitForTts(text: string, maxChars: number): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [""];
  if (normalized.length <= maxChars) return [normalized];

  const chunks: string[] = [];
  let current = "";

  for (const sentence of normalized.match(/[^.!?]+[.!?]*\s*/g) ?? [normalized]) {
    const part = sentence.trim();
    if (!part) continue;

    if (part.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      chunks.push(...splitLongPart(part, maxChars));
      continue;
    }

    const next = current ? `${current} ${part}` : part;
    if (next.length > maxChars) {
      chunks.push(current);
      current = part;
    } else {
      current = next;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

function splitLongPart(text: string, maxChars: number): string[] {
  const chunks: string[] = [];
  let current = "";

  for (const word of text.split(" ")) {
    if (word.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      for (let i = 0; i < word.length; i += maxChars) {
        chunks.push(word.slice(i, i + maxChars));
      }
      continue;
    }

    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars) {
      chunks.push(current);
      current = word;
    } else {
      current = next;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}
