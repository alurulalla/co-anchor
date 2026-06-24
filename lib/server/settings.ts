import { supabaseAdmin } from "../supabase/admin";

export type SettingKey =
  | "anthropicApiKey"
  | "claudeModel"
  | "embeddingProvider"
  | "openaiApiKey"
  | "openrouterApiKey"
  | "embeddingModel"
  | "embeddingDimensions"
  | "ttsProvider"
  | "vapiPublicKey"
  | "vapiAssistantId"
  | "vapiApiKey"
  | "sarvamApiKey"
  | "sarvamModel"
  | "sarvamLanguage"
  | "awsAccessKeyId"
  | "awsSecretAccessKey"
  | "awsRegion";

export type AppSettings = Record<SettingKey, string>;

const DEFAULTS: AppSettings = {
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || "",
  claudeModel: process.env.CLAUDE_MODEL || "claude-sonnet-4-6",
  embeddingProvider: process.env.EMBEDDING_PROVIDER || "openai",
  openaiApiKey: process.env.OPENAI_API_KEY || "",
  openrouterApiKey: process.env.OPENROUTER_API_KEY || "",
  embeddingModel: process.env.OPENAI_EMBEDDING_MODEL || process.env.EMBEDDING_MODEL || "text-embedding-3-small",
  embeddingDimensions: process.env.EMBEDDING_DIMENSIONS || "1536",
  ttsProvider: process.env.NEXT_PUBLIC_TTS_PROVIDER || "polly",
  vapiPublicKey: process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPI_API_KEY || "",
  vapiAssistantId: process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID || "",
  vapiApiKey: process.env.VAPI_API_KEY || "",
  sarvamApiKey: process.env.SARVAM_API_KEY || "",
  sarvamModel: process.env.SARVAM_MODEL || "bulbul:v2",
  sarvamLanguage: process.env.SARVAM_LANGUAGE || "en-IN",
  awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
  awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  awsRegion: process.env.AWS_REGION || "us-east-1",
};

export const SETTING_KEYS = Object.keys(DEFAULTS) as SettingKey[];

export async function getAppSettings(): Promise<AppSettings> {
  const settings = { ...DEFAULTS };
  const { data, error } = await supabaseAdmin.from("app_settings").select("key,value");
  if (error) throw new Error(error.message);

  for (const row of data ?? []) {
    const key = row.key as SettingKey;
    if (SETTING_KEYS.includes(key)) settings[key] = row.value ?? "";
  }

  return settings;
}

export async function saveAppSettings(input: Partial<AppSettings>) {
  const rows = Object.entries(input)
    .filter(([key, value]) => SETTING_KEYS.includes(key as SettingKey) && value !== undefined)
    .map(([key, value]) => ({ key, value: String(value ?? "") }));

  if (rows.length === 0) return;
  const { error } = await supabaseAdmin.from("app_settings").upsert(rows, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

export function maskSecret(value: string): string {
  if (!value) return "";
  if (value.length <= 8) return "••••";
  return `${value.slice(0, 4)}••••${value.slice(-4)}`;
}
