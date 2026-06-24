import { NextResponse } from "next/server";
import { searchEventBrain } from "../../../../../lib/server/eventBrain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      query?: string;
      question?: string;
      limit?: number;
      message?: { content?: string };
    };
    const query = (body.query || body.question || body.message?.content || "").trim();
    if (!query) return NextResponse.json({ error: "query is required" }, { status: 400 });

    const matches = await searchEventBrain({
      eventId: params.id,
      query,
      limit: body.limit,
    });

    const answerContext = matches
      .map((match, index) => `[${index + 1}] ${match.title} (${Math.round(match.similarity * 100)}%)\n${match.content}`)
      .join("\n\n");

    return NextResponse.json({
      query,
      matches,
      answerContext,
      result: answerContext || "No relevant event brain context found.",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Event brain search failed";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
