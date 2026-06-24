import { NextResponse } from "next/server";
import { synthesize } from "../../../../lib/server/tts";

export const runtime = "nodejs";

// POST /api/persona/test-voice — synthesize a sample via Polly → base64 MP3.
export async function POST(req: Request) {
  const { voiceId, text } = await req.json().catch(() => ({}));
  if (!voiceId) {
    return NextResponse.json({ error: "voiceId is required" }, { status: 400 });
  }

  const sample =
    text ||
    "Hi, I'm your AI co-anchor. This is how I'll sound on stage today. Let's put on a great show.";

  try {
    const audio = await synthesize(sample, voiceId);
    return NextResponse.json({ audio, format: "mp3" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "synthesis failed";
    return NextResponse.json({ error: `Voice synthesis failed: ${message}` }, { status: 503 });
  }
}
