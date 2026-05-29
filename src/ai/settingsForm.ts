import type { AiSettings } from "../types";

const KEEP_EXISTING_API_KEY = "__KEEP_EXISTING__";

export function prepareAiSettingsSavePayload(form: AiSettings, hasApiKey: boolean): AiSettings {
  const apiKey = hasApiKey && !form.apiKey.trim() ? KEEP_EXISTING_API_KEY : form.apiKey;
  return { ...form, apiKey };
}

export function getApiPermissionOrigin(baseUrl: string): string | undefined {
  if (!baseUrl.trim()) {
    return undefined;
  }

  try {
    const url = new URL(baseUrl);
    return `${url.protocol}//${url.host}/*`;
  } catch {
    return undefined;
  }
}
