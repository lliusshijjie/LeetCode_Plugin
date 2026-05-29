import type { CodeStyleAnalysis, DiffResult, EditorDetectResult, RewriteResult } from "../types";

const POPUP_HISTORY_PREFIX = "popupHistory:";

export type PopupViewState = "idle" | "loading" | "ready" | "error";

export type PopupHistoryState = {
  viewState: PopupViewState;
  message: string;
  detectResult?: EditorDetectResult;
  code: string;
  analysis?: CodeStyleAnalysis;
  rewriteResult?: RewriteResult;
  diffResult?: DiffResult;
  diffViewed: boolean;
  profileId: string;
};

export function createPopupHistoryKey(url: string): string {
  return `${POPUP_HISTORY_PREFIX}${encodeURIComponent(url)}`;
}

export async function getPopupHistoryState(url: string): Promise<PopupHistoryState | undefined> {
  const key = createPopupHistoryKey(url);
  const result = await chrome.storage.local.get(key);
  const state = result[key];
  if (!state || typeof state !== "object") {
    return undefined;
  }
  return state as PopupHistoryState;
}

export async function savePopupHistoryState(url: string, state: PopupHistoryState): Promise<void> {
  const key = createPopupHistoryKey(url);
  await chrome.storage.local.set({ [key]: state });
}
