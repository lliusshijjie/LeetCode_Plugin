import type { UserSettings } from "../types";

const SETTINGS_KEY = "settings";

export const defaultSettings: UserSettings = {
  defaultProfileId: "competitive",
  enableCloudMode: false,
  confirmBeforeApply: true,
  maxSnapshotsPerProblem: 10
};

export async function getSettings(): Promise<UserSettings> {
  const result = await chrome.storage.local.get(SETTINGS_KEY);
  return { ...defaultSettings, ...(result[SETTINGS_KEY] ?? {}) };
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
}
