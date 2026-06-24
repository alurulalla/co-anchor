import SettingsForm from "../../components/SettingsForm";
import { getAppSettings, maskSecret, type AppSettings } from "../../lib/server/settings";

const SECRET_KEYS: (keyof AppSettings)[] = [
  "anthropicApiKey",
  "openaiApiKey",
  "openrouterApiKey",
  "vapiApiKey",
  "sarvamApiKey",
  "awsAccessKeyId",
  "awsSecretAccessKey",
];

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function SettingsPage() {
  const settings = await getAppSettings();
  const safeSettings = {
    ...settings,
    ...Object.fromEntries(SECRET_KEYS.map((key) => [key, ""])),
  } as AppSettings;

  return (
    <SettingsForm
      initialSettings={safeSettings}
      initialConfigured={Object.fromEntries(SECRET_KEYS.map((key) => [key, !!settings[key]])) as Record<keyof AppSettings, boolean>}
      initialMasked={Object.fromEntries(SECRET_KEYS.map((key) => [key, maskSecret(settings[key])])) as Record<keyof AppSettings, string>}
    />
  );
}
