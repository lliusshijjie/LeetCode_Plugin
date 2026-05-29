import type { AiSettings, SafeAiSettings } from "../types";

export const AI_SETTINGS_KEY = "aiSettings";

export const defaultAiSettings: AiSettings = {
  enabled: false,
  providerType: "openai-compatible",
  baseUrl: "",
  apiKey: "",
  model: "",
  temperature: 0.2
};

export function sanitizeAiSettings(settings: AiSettings): SafeAiSettings {
  return {
    ...settings,
    hasApiKey: settings.apiKey.trim().length > 0
  };
}

export async function getAiSettings(): Promise<AiSettings> {
  const result = await chrome.storage.local.get(AI_SETTINGS_KEY);
  return { ...defaultAiSettings, ...(result[AI_SETTINGS_KEY] ?? {}) };
}

export async function saveAiSettings(settings: AiSettings): Promise<SafeAiSettings> {
  const existing = await getAiSettings();
  const normalized = normalizeAiSettings({
    ...settings,
    apiKey: settings.apiKey === "__KEEP_EXISTING__" ? existing.apiKey : settings.apiKey
  });
  await chrome.storage.local.set({ [AI_SETTINGS_KEY]: normalized });
  return sanitizeAiSettings(normalized);
}

export function normalizeAiSettings(settings: AiSettings): AiSettings {
  return {
    ...defaultAiSettings,
    ...settings,
    baseUrl: settings.baseUrl.trim().replace(/\/+$/, ""),
    apiKey: settings.apiKey.trim(),
    model: settings.model.trim(),
    temperature: clampTemperature(settings.temperature)
  };
}

function clampTemperature(value: number): number {
  if (!Number.isFinite(value)) {
    return defaultAiSettings.temperature;
  }
  return Math.min(1, Math.max(0, value));
}
