import { SARVAM_VOICES } from "../voices";

// Sarvam.ai TTS (bulbul) — Indian languages + natural Indian-accented voices.
// Server-only. Returns base64 MP3 (we request the mp3 codec) so it plugs into
// the same browser player as Polly.
const ENDPOINT = "https://api.sarvam.ai/text-to-speech";

export async function synthesizeSarvam(text: string, voiceId: string): Promise<string> {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set");

  const model = process.env.SARVAM_MODEL || "bulbul:v2";
  const language = process.env.SARVAM_LANGUAGE || "en-IN";
  // Fall back to a valid speaker if the saved persona voice isn't a Sarvam one.
  const speaker = SARVAM_VOICES.includes(voiceId) ? voiceId : SARVAM_VOICES[0];

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      target_language_code: language,
      model,
      speaker,
      output_audio_codec: "mp3",
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Sarvam ${res.status}: ${detail.slice(0, 200)}`);
  }

  const data = (await res.json()) as { audios?: string[] };
  const audio = data.audios?.[0];
  if (!audio) throw new Error("Sarvam returned no audio");
  return audio; // base64 MP3
}
