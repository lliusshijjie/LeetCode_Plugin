import type { DiffLine } from "../types";

const FULLSCREEN_VIEWER_KEY = "fullscreenViewerPayload";

export type FullscreenViewerMode = "code" | "diff";

export type FullscreenViewerPayload = {
  mode: FullscreenViewerMode;
  code: string;
  diffLines: DiffLine[];
  createdAt: number;
};

export async function saveFullscreenViewerPayload(payload: FullscreenViewerPayload): Promise<void> {
  await chrome.storage.local.set({ [FULLSCREEN_VIEWER_KEY]: payload });
}

export async function getFullscreenViewerPayload(): Promise<FullscreenViewerPayload | undefined> {
  const result = await chrome.storage.local.get(FULLSCREEN_VIEWER_KEY);
  const payload = result[FULLSCREEN_VIEWER_KEY];
  if (!payload || typeof payload !== "object") {
    return undefined;
  }
  return payload as FullscreenViewerPayload;
}
