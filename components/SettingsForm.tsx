"use client";

import { useState } from "react";
import Panel from "./ui/Panel";
import { SettingsApi, type AppSettings } from "../lib/api";

type SecretStatus = Record<keyof AppSettings, boolean>;
type MaskedStatus = Record<keyof AppSettings, string>;

export default function SettingsForm({
  initialSettings,
  initialConfigured,
  initialMasked,
}: {
  initialSettings: AppSettings;
  initialConfigured: Partial<SecretStatus>;
  initialMasked: Partial<MaskedStatus>;
}) {
  const [settings, setSettings] = useState<AppSettings>(initialSettings);
  const [configured, setConfigured] = useState<Partial<SecretStatus>>(initialConfigured);
  const [masked, setMasked] = useState<Partial<MaskedStatus>>(initialMasked);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  function update<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  function togglePanel(key: string) {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await SettingsApi.save(settings);
      const fresh = await SettingsApi.get();
      setSettings(fresh.settings);
      setConfigured(fresh.configured);
      setMasked(fresh.masked);
      setMessage("Settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
            Providers, models, and API keys
          </p>
        </div>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>

      {message && <div className="panel border-done/40 p-3 text-sm text-done">{message}</div>}
      {error && <div className="panel border-live/40 p-3 text-sm text-live-soft">{error}</div>}

      <Panel title="Claude" step={1} collapsible collapsed={!!collapsed.claude} onToggle={() => togglePanel("claude")}>
        <div className="grid gap-4 md:grid-cols-2">
          <SecretInput label="Anthropic API key" value={settings.anthropicApiKey} configured={configured.anthropicApiKey} masked={masked.anthropicApiKey} onChange={(value) => update("anthropicApiKey", value)} />
          <Field label="Claude model">
            <input value={settings.claudeModel} onChange={(e) => update("claudeModel", e.target.value)} className="input" />
          </Field>
        </div>
      </Panel>

      <Panel title="Event Brain Embeddings" step={2} collapsible collapsed={!!collapsed.embeddings} onToggle={() => togglePanel("embeddings")}>
        <div className="mb-4 rounded-md border border-line bg-base p-3 font-mono text-xs text-muted">
          Active: <span className="text-fg">{settings.embeddingProvider}</span> /{" "}
          <span className="text-fg">{settings.embeddingModel}</span> /{" "}
          <span className="text-fg">{settings.embeddingDimensions} dims</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Embedding provider">
            <select value={settings.embeddingProvider} onChange={(e) => update("embeddingProvider", e.target.value)} className="input">
              <option value="openai">OpenAI</option>
              <option value="openrouter">OpenRouter</option>
            </select>
          </Field>
          <Field label="Embedding model">
            <input value={settings.embeddingModel} onChange={(e) => update("embeddingModel", e.target.value)} className="input" placeholder="text-embedding-3-small or openai/text-embedding-3-small" />
          </Field>
          <Field label="Embedding dimensions">
            <input value={settings.embeddingDimensions} onChange={(e) => update("embeddingDimensions", e.target.value)} className="input" />
          </Field>
          <SecretInput label="OpenAI API key" value={settings.openaiApiKey} configured={configured.openaiApiKey} masked={masked.openaiApiKey} onChange={(value) => update("openaiApiKey", value)} />
          <SecretInput label="OpenRouter API key" value={settings.openrouterApiKey} configured={configured.openrouterApiKey} masked={masked.openrouterApiKey} onChange={(value) => update("openrouterApiKey", value)} />
        </div>
      </Panel>

      <Panel title="Voice" step={3} collapsible collapsed={!!collapsed.voice} onToggle={() => togglePanel("voice")}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="TTS provider">
            <select value={settings.ttsProvider} onChange={(e) => update("ttsProvider", e.target.value)} className="input">
              <option value="vapi">Vapi</option>
              <option value="sarvam">Sarvam</option>
              <option value="polly">Amazon Polly</option>
            </select>
          </Field>
          <Field label="Vapi assistant ID">
            <input value={settings.vapiAssistantId} onChange={(e) => update("vapiAssistantId", e.target.value)} className="input" />
          </Field>
          <Field label="Vapi public key">
            <input value={settings.vapiPublicKey} onChange={(e) => update("vapiPublicKey", e.target.value)} className="input" />
          </Field>
          <SecretInput label="Vapi private API key" value={settings.vapiApiKey} configured={configured.vapiApiKey} masked={masked.vapiApiKey} onChange={(value) => update("vapiApiKey", value)} />
        </div>
      </Panel>

      <Panel title="Other Voice Providers" step={4} collapsible collapsed={!!collapsed.otherVoice} onToggle={() => togglePanel("otherVoice")}>
        <div className="grid gap-4 md:grid-cols-2">
          <SecretInput label="Sarvam API key" value={settings.sarvamApiKey} configured={configured.sarvamApiKey} masked={masked.sarvamApiKey} onChange={(value) => update("sarvamApiKey", value)} />
          <Field label="Sarvam model">
            <input value={settings.sarvamModel} onChange={(e) => update("sarvamModel", e.target.value)} className="input" />
          </Field>
          <Field label="Sarvam language">
            <input value={settings.sarvamLanguage} onChange={(e) => update("sarvamLanguage", e.target.value)} className="input" />
          </Field>
          <SecretInput label="AWS access key ID" value={settings.awsAccessKeyId} configured={configured.awsAccessKeyId} masked={masked.awsAccessKeyId} onChange={(value) => update("awsAccessKeyId", value)} />
          <SecretInput label="AWS secret access key" value={settings.awsSecretAccessKey} configured={configured.awsSecretAccessKey} masked={masked.awsSecretAccessKey} onChange={(value) => update("awsSecretAccessKey", value)} />
          <Field label="AWS region">
            <input value={settings.awsRegion} onChange={(e) => update("awsRegion", e.target.value)} className="input" />
          </Field>
        </div>
      </Panel>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

function SecretInput({
  label,
  value,
  configured,
  masked,
  onChange,
}: {
  label: string;
  value: string;
  configured?: boolean;
  masked?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field">
      <span className="label">
        {label}
        {configured && <span className="ml-2 text-done">configured {masked ? `(${masked})` : ""}</span>}
      </span>
      <input
        type="password"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={configured ? "Saved key is kept unless you paste a new one" : "Paste key"}
        className="input"
      />
    </label>
  );
}
