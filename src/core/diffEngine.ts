import { diffLines } from "diff";
import type { DiffLine, DiffResult } from "../types";

export function createUnifiedDiff(originalCode: string, rewrittenCode: string): DiffResult {
  const parts = diffLines(originalCode, rewrittenCode);
  const lines = parts.flatMap((part) => {
    const type: DiffLine["type"] = part.added ? "added" : part.removed ? "removed" : "unchanged";
    return part.value
      .replace(/\n$/, "")
      .split("\n")
      .filter((line) => line.length > 0)
      .map((text) => ({ type, text }));
  });

  return {
    hasChanges: parts.some((part) => part.added || part.removed),
    lines
  };
}
