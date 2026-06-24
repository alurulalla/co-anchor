import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../../../lib/supabase/admin";
import { generateLine } from "../../../../../lib/server/claude";

export const runtime = "nodejs";

// POST /api/segments/:sid/generate — Claude writes the AI line for a segment,
// persists it, and returns the updated segment. Reads event context via the
// service-role client (server-side).
export async function POST(_req: Request, { params }: { params: { sid: string } }) {
  const { sid } = params;

  const { data: segment, error: segErr } = await supabaseAdmin
    .from("segments")
    .select("*")
    .eq("id", sid)
    .single();
  if (segErr || !segment) {
    return NextResponse.json({ error: "Segment not found" }, { status: 404 });
  }

  const eventId = segment.eventId as string;
  const [{ data: event }, { data: persona }, { data: segments }, { data: context }, { data: humanAnchors }] =
    await Promise.all([
      supabaseAdmin.from("events").select("*").eq("id", eventId).single(),
      supabaseAdmin.from("personas").select("*").eq("eventId", eventId).maybeSingle(),
      supabaseAdmin.from("segments").select("*").eq("eventId", eventId).order("orderIndex"),
      supabaseAdmin.from("context_items").select("*").eq("eventId", eventId),
      supabaseAdmin.from("human_anchors").select("*").eq("eventId", eventId).order("orderIndex"),
    ]);

  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const prev = (segments ?? []).find((s) => s.orderIndex === segment.orderIndex - 1);
  // Pass ALL bios (+ theme) so Claude can pick the right speaker for this
  // segment — name segments after the speaker (e.g. "Keynote — Ravi Kumar").
  const bios = (context ?? []).filter((c) => c.type === "bio").map((c) => c.content);
  const themes = (context ?? []).filter((c) => c.type === "theme").map((c) => c.content);
  const bio = [...bios, ...themes.map((t) => `Theme: ${t}`)].join("\n") || null;

  try {
    const line = await generateLine({
      eventName: event.name,
      eventType: event.type,
      anchorName: persona?.anchorName ?? "the AI anchor",
      tone: persona?.tone ?? "casual",
      segmentName: segment.name,
      prevSegmentName: prev?.name ?? null,
      bio: bio ?? null,
      humanAnchors: formatHumanAnchors(humanAnchors ?? []),
    });

    const { data: updated, error: updErr } = await supabaseAdmin
      .from("segments")
      .update({ aiLine: line })
      .eq("id", sid)
      .select("*")
      .single();
    if (updErr) throw updErr;

    return NextResponse.json(updated);
  } catch (err) {
    const message = err instanceof Error ? err.message : "generation failed";
    return NextResponse.json({ error: `Claude not configured: ${message}` }, { status: 503 });
  }
}

function formatHumanAnchors(anchors: Record<string, unknown>[]): string | null {
  const lines = anchors
    .map((anchor, index) =>
      [
        `${index + 1}. ${anchor.name}${anchor.role ? ` (${anchor.role})` : ""}`,
        anchor.pronunciation ? `Pronunciation: ${anchor.pronunciation}` : null,
        anchor.handoffNotes ? `Handback: ${anchor.handoffNotes}` : null,
      ]
        .filter(Boolean)
        .join("\n")
    )
    .filter(Boolean);

  return lines.length ? lines.join("\n\n") : null;
}
