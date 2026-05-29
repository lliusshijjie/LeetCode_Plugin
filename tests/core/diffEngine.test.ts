import { describe, expect, it } from "vitest";
import { createUnifiedDiff } from "../../src/core/diffEngine";

describe("createUnifiedDiff", () => {
  it("emits added and removed lines", () => {
    const diff = createUnifiedDiff("int res = 0;\nreturn res;", "int ans = 0;\nreturn ans;");

    expect(diff.hasChanges).toBe(true);
    expect(diff.lines.some((line) => line.type === "removed" && line.text.includes("res"))).toBe(true);
    expect(diff.lines.some((line) => line.type === "added" && line.text.includes("ans"))).toBe(true);
  });
});
