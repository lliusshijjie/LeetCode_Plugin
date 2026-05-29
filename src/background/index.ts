import { rewriteCodeWithAi } from "../ai/aiRewriteService";
import { defaultAiSettings, getAiSettings, sanitizeAiSettings, saveAiSettings } from "../ai/settings";
import { validateAssistantMessage } from "../messaging/messages";
import type { AiSettings } from "../types";

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get("settings").then((result) => {
    if (!result.settings) {
      chrome.storage.local.set({
        settings: {
          defaultProfileId: "competitive",
          enableCloudMode: false,
          confirmBeforeApply: true,
          maxSnapshotsPerProblem: 10
        }
      });
    }
  });

  chrome.storage.local.get("aiSettings").then((result) => {
    if (!result.aiSettings) {
      chrome.storage.local.set({ aiSettings: defaultAiSettings });
    }
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const validated = validateAssistantMessage(message);
  if (!validated.ok) {
    sendResponse({ ok: false, error: validated.error });
    return false;
  }

  void handleMessage(validated.message).then(sendResponse);
  return true;
});

async function handleMessage(message: { type: string; payload: Record<string, unknown> }) {
  switch (message.type) {
    case "GET_AI_SETTINGS":
      return { ok: true, settings: sanitizeAiSettings(await getAiSettings()) };
    case "SAVE_AI_SETTINGS":
      return { ok: true, settings: await saveAiSettings(message.payload as unknown as AiSettings) };
    case "AI_REWRITE_CODE":
      return rewriteCodeWithAi({
        code: String(message.payload.code ?? ""),
        language: String(message.payload.language ?? "cpp"),
        profileId: String(message.payload.profileId ?? "competitive")
      });
    default:
      return { ok: false, error: "Unsupported background message." };
  }
}
