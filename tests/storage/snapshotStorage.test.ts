import { describe, expect, it } from "vitest";
import { createSnapshotKey, limitSnapshots } from "../../src/storage/snapshotStorage";
import type { CodeSnapshot } from "../../src/types";

describe("snapshot storage helpers", () => {
  it("uses problem slug when available and caps snapshots to the newest ten", () => {
    const snapshots: CodeSnapshot[] = Array.from({ length: 12 }, (_, index) => ({
      id: `id-${index}`,
      url: "https://leetcode.cn/problems/two-sum/",
      problemSlug: "two-sum",
      language: "cpp",
      code: String(index),
      createdAt: index
    }));

    expect(createSnapshotKey("two-sum")).toBe("leetcode-style-assistant:snapshots:two-sum");
    expect(limitSnapshots(snapshots)).toHaveLength(10);
    expect(limitSnapshots(snapshots)[0].id).toBe("id-11");
  });

  it("falls back to a stable page key without a slug", () => {
    expect(createSnapshotKey(undefined, "https://leetcode.com/problemset/")).toBe(
      "leetcode-style-assistant:snapshots:https%3A%2F%2Fleetcode.com%2Fproblemset%2F"
    );
  });
});
