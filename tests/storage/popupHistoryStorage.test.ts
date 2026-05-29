import { describe, expect, it } from "vitest";
import { createPopupHistoryKey } from "../../src/storage/popupHistoryStorage";

describe("popup history storage helpers", () => {
  it("creates a stable key from current page url", () => {
    expect(createPopupHistoryKey("https://leetcode.cn/problems/two-sum/description/")).toBe(
      "popupHistory:https%3A%2F%2Fleetcode.cn%2Fproblems%2Ftwo-sum%2Fdescription%2F"
    );
  });
});
