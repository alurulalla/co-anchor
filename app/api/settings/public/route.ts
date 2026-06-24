import { NextResponse } from "next/server";
import { getAppSettings } from "../../../../lib/server/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const settings = await getAppSettings();
  const response = NextResponse.json({
    ttsProvider: settings.ttsProvider,
    vapiPublicKey: settings.vapiPublicKey,
    vapiAssistantId: settings.vapiAssistantId,
  });
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}
