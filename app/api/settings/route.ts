import { NextResponse } from "next/server";
import { getAppSettings, maskSecret, saveAppSettings, type AppSettings } from "../../../lib/server/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SECRET_KEYS: (keyof AppSettings)[] = [
  "anthropicApiKey",
  "openaiApiKey",
  "openrouterApiKey",
  "vapiApiKey",
  "sarvamApiKey",
  "awsAccessKeyId",
  "awsSecretAccessKey",
];

export async function GET() {
  try {
    const settings = await getAppSettings();
    return noStore(NextResponse.json({
      settings: {
        ...settings,
        ...Object.fromEntries(SECRET_KEYS.map((key) => [key, ""])),
      },
      configured: Object.fromEntries(SECRET_KEYS.map((key) => [key, !!settings[key]])),
      masked: Object.fromEntries(SECRET_KEYS.map((key) => [key, maskSecret(settings[key])])),
    }));
  } catch (err) {
    // Most commonly: the app_settings table doesn't exist yet (run migration
    // 0005_app_settings.sql). Surface it instead of silently using defaults.
    const message = err instanceof Error ? err.message : "Could not load settings";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Partial<AppSettings>;
    const current = await getAppSettings();
    const next: Partial<AppSettings> = {};

    for (const [key, value] of Object.entries(body)) {
      const typedKey = key as keyof AppSettings;
      if (SECRET_KEYS.includes(typedKey) && !value) continue;
      next[typedKey] = String(value ?? "");
    }

    await saveAppSettings(next);
    return noStore(NextResponse.json({ ok: true, settings: { ...current, ...next } }));
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save settings";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}
