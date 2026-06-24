import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../lib/supabase/admin";
import { generateRecap } from "../../../../lib/server/claude";

export const runtime = "nodejs";

// POST /api/recap/:id — generate a recap from the transcript via Claude and
// upsert it into the recaps table. Reads context with the service-role client.
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const id = params.id;

  const [{ data: event }, { data: segments }, { data: transcripts }] = await Promise.all([
    supabaseAdmin.from("events").select("*").eq("id", id).single(),
    supabaseAdmin.from("segments").select("*").eq("eventId", id).order("orderIndex"),
    supabaseAdmin.from("transcripts").select("*").eq("eventId", id).order("timestamp"),
  ]);

  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const transcript = (transcripts ?? [])
    .map((t) => `${t.speaker === "ai" ? "AI" : "Human"}: ${t.content}`)
    .join("\n");

  try {
    const recap = await generateRecap({
      eventName: event.name,
      eventType: event.type,
      segments: (segments ?? []).map((s) => s.name),
      transcript,
    });

    const { data: saved, error } = await supabaseAdmin
      .from("recaps")
      .upsert({ eventId: id, ...recap, generatedAt: new Date().toISOString() }, { onConflict: "eventId" })
      .select("*")
      .single();
    if (error) throw error;

    return NextResponse.json(saved);
  } catch (err) {
    const message = err instanceof Error ? err.message : "recap failed";
    return NextResponse.json({ error: `Claude not configured: ${message}` }, { status: 503 });
  }
}
