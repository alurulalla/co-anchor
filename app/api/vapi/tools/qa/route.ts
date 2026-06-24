import { NextResponse } from "next/server";
import { getAppSettings } from "../../../../../lib/server/settings";
import { supabaseAdmin } from "../../../../../lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ToolCall = {
  id?: string;
  name?: string;
  arguments?: Record<string, unknown>;
  function?: {
    name?: string;
    parameters?: Record<string, unknown>;
  };
};

type VapiToolPayload = {
  message?: {
    type?: string;
    toolCallList?: ToolCall[];
    toolWithToolCallList?: Array<ToolCall & { toolCall?: ToolCall }>;
  };
  eventId?: string;
  question?: string;
  source?: string;
};

export async function POST(req: Request) {
  const url = new URL(req.url);
  const body = (await req.json().catch(() => ({}))) as VapiToolPayload;

  const authError = await validateToolAuth(req, url);
  if (authError) return authError;

  const calls = extractToolCalls(body);
  if (calls.length === 0) {
    const result = await captureQuestion({
      eventId: stringFrom(body.eventId) || url.searchParams.get("eventId") || "",
      question: stringFrom(body.question),
      source: stringFrom(body.source) || "vapi",
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true, result: result.message });
  }

  const results = [];
  for (const call of calls) {
    const args = extractArguments(call);
    const result = await captureQuestion({
      eventId: stringFrom(args.eventId) || url.searchParams.get("eventId") || "",
      question: stringFrom(args.question),
      source: stringFrom(args.source) || "vapi",
    });

    results.push({
      toolCallId: call.id || call.function?.name || "capture_qa_question",
      result: result.ok ? result.message : result.error,
    });
  }

  return NextResponse.json({ results });
}

async function validateToolAuth(req: Request, url: URL): Promise<NextResponse | null> {
  const settings = await getAppSettings();
  const expected = settings.vapiApiKey || process.env.VAPI_API_KEY || "";
  if (!expected) {
    return NextResponse.json(
      { error: "Set the Vapi private API key in Settings before enabling Vapi tools." },
      { status: 503 }
    );
  }

  const auth = req.headers.get("authorization") || "";
  const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  const token = url.searchParams.get("token") || req.headers.get("x-vapi-tool-token") || bearer;
  if (token !== expected) {
    return NextResponse.json({ error: "Unauthorized Vapi tool call." }, { status: 401 });
  }

  return null;
}

function extractToolCalls(body: VapiToolPayload): ToolCall[] {
  const direct = body.message?.toolCallList ?? [];
  if (direct.length > 0) {
    return direct.filter(isQaToolCall);
  }

  const nested =
    body.message?.toolWithToolCallList
      ?.map((item) => item.toolCall ?? item)
      .filter(Boolean) ?? [];

  return nested.filter(isQaToolCall);
}

function isQaToolCall(call: ToolCall): boolean {
  const name = call.name || call.function?.name || "";
  return ["capture_qa_question", "add_qa_question"].includes(name);
}

function extractArguments(call: ToolCall): Record<string, unknown> {
  return call.arguments ?? call.function?.parameters ?? {};
}

async function captureQuestion(input: { eventId: string; question: string; source: string }) {
  const eventId = input.eventId.trim();
  const question = input.question.trim();
  if (!eventId) return { ok: false, error: "Missing eventId." };
  if (!question) return { ok: false, error: "Missing question." };

  const { error } = await supabaseAdmin.from("qa_questions").insert({
    eventId,
    question,
    source: "manual",
    status: "pending",
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true, message: `Captured Q&A question: ${question}` };
}

function stringFrom(value: unknown): string {
  return typeof value === "string" ? value : "";
}
