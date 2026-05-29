import type { CodeSnapshot } from "../types";

const SNAPSHOT_PREFIX = "leetcode-style-assistant:snapshots:";
const DEFAULT_MAX_SNAPSHOTS = 10;

export function createSnapshotKey(problemSlug?: string, url?: string): string {
  return `${SNAPSHOT_PREFIX}${problemSlug ?? encodeURIComponent(url ?? "unknown")}`;
}

export function limitSnapshots(snapshots: CodeSnapshot[], max = DEFAULT_MAX_SNAPSHOTS): CodeSnapshot[] {
  return [...snapshots].sort((a, b) => b.createdAt - a.createdAt).slice(0, max);
}

export async function saveSnapshot(snapshot: CodeSnapshot, max = DEFAULT_MAX_SNAPSHOTS): Promise<void> {
  const key = createSnapshotKey(snapshot.problemSlug, snapshot.url);
  const existing = await getSnapshots(snapshot.problemSlug, snapshot.url);
  const snapshots = limitSnapshots([snapshot, ...existing], max);
  await chrome.storage.local.set({ [key]: snapshots });
}

export async function getSnapshots(problemSlug?: string, url?: string): Promise<CodeSnapshot[]> {
  const key = createSnapshotKey(problemSlug, url);
  const result = await chrome.storage.local.get(key);
  return Array.isArray(result[key]) ? (result[key] as CodeSnapshot[]) : [];
}

export async function getLatestSnapshot(problemSlug?: string, url?: string): Promise<CodeSnapshot | undefined> {
  return limitSnapshots(await getSnapshots(problemSlug, url))[0];
}

export function createSnapshot(input: {
  url: string;
  problemSlug?: string;
  language: string;
  code: string;
}): CodeSnapshot {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    url: input.url,
    problemSlug: input.problemSlug,
    language: input.language,
    code: input.code,
    createdAt: Date.now()
  };
}
