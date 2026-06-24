import { PollyClient, SynthesizeSpeechCommand, type Engine, type VoiceId } from "@aws-sdk/client-polly";

// Amazon Polly TTS. Server-only (used by route handlers).
const region = process.env.AWS_REGION || "us-east-1";
const hasCreds = !!(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);

export const polly = hasCreds ? new PollyClient({ region }) : null;

// Voices that support Polly's "generative" engine (most human-sounding).
// Everything else falls back to "neural". Generative requires a supported
// region (us-east-1, us-west-2, eu-central-1, ap-northeast-1, …).
const GENERATIVE = new Set(["Ruth", "Matthew", "Joanna", "Stephen", "Danielle", "Amy"]);

// Dropdown order — most human (generative) first. Kajal/Aditi = en-IN (neural).
export const POLLY_VOICES = ["Ruth", "Matthew", "Joanna", "Stephen", "Danielle", "Amy", "Kajal", "Aditi"];

async function synth(text: string, voiceId: string, engine: Engine): Promise<string> {
  const res = await polly!.send(
    new SynthesizeSpeechCommand({
      Text: text,
      VoiceId: voiceId as VoiceId,
      Engine: engine,
      OutputFormat: "mp3",
    })
  );
  if (!res.AudioStream) throw new Error("Polly returned no audio");
  const bytes = await res.AudioStream.transformToByteArray();
  return Buffer.from(bytes).toString("base64");
}

// Synthesizes text to MP3 (base64). Uses the generative engine when the voice
// supports it; on any failure (e.g. region without generative) retries on neural.
export async function synthesize(text: string, voiceId: string): Promise<string> {
  if (!polly) throw new Error("AWS credentials are not set");

  const engine: Engine = GENERATIVE.has(voiceId) ? "generative" : "neural";
  try {
    return await synth(text, voiceId, engine);
  } catch (err) {
    if (engine !== "neural") {
      // Generative not available here → fall back so the user still hears a voice.
      return await synth(text, voiceId, "neural");
    }
    throw err;
  }
}
