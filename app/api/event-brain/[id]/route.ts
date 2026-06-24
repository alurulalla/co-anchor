import { NextResponse } from "next/server";
import {
  deleteEventBrainDocument,
  ingestEventBrainDocument,
  listEventBrainDocuments,
} from "../../../../lib/server/eventBrain";
import type { ContextType } from "../../../../lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const documents = await listEventBrainDocuments(params.id);
    return NextResponse.json({ documents });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load event brain";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const form = await req.formData();
    const type = String(form.get("type") || "note") as ContextType;
    const title = String(form.get("title") || "").trim();
    const pastedContent = String(form.get("content") || "").trim();
    const file = form.get("file");

    let content = pastedContent;
    let source = "manual";
    let documentTitle = title || labelFor(type);

    if (file instanceof File) {
      const { extractTextFromFile } = await import("../../../../lib/server/eventBrainExtract");
      content = await extractTextFromFile(file);
      source = file.name;
      documentTitle = title || file.name;
    }

    const document = await ingestEventBrainDocument({
      eventId: params.id,
      title: documentTitle,
      type,
      source,
      content,
    });

    return NextResponse.json({ document });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to ingest event brain";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  try {
    const { documentId } = (await req.json().catch(() => ({}))) as { documentId?: string };
    if (!documentId) return NextResponse.json({ error: "documentId is required" }, { status: 400 });
    await deleteEventBrainDocument(params.id, documentId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete event brain document";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

function labelFor(type: ContextType) {
  return type.replace(/^\w/, (char) => char.toUpperCase());
}
