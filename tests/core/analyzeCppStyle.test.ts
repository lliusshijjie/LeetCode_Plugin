import { describe, expect, it } from "vitest";
import { analyzeCppStyle } from "../../src/core/analyzeCppStyle";
import { builtInProfiles } from "../../src/core/styleProfiles";

describe("analyzeCppStyle", () => {
  it("detects mixed naming, template comments, and helper functions", () => {
    const code = `
class Solution {
public:
    int helper(vector<int>& nums) {
        // initialize result
        int resultValueForAnswer = 0;
        for (int i = 0; i < nums.size(); i++) {
            resultValueForAnswer += nums[i];
        }
        return resultValueForAnswer;
    }

    int maxSubArray(vector<int>& nums) {
        int l = 0, right = nums.size() - 1;
        int ans = helper(nums);
        return ans;
    }
};`;

    const result = analyzeCppStyle(code, "cpp", builtInProfiles.interviewClear);

    expect(result.lineCount).toBeGreaterThan(10);
    expect(result.naming.style).toBe("mixed");
    expect(result.naming.issues.join(" ")).toContain("l/r");
    expect(result.comments.level).toBe("template-like");
    expect(result.structure.style).toBe("helper-functions");
    expect(result.suggestions.length).toBeGreaterThanOrEqual(3);
    expect(result.suggestions.length).toBeLessThanOrEqual(5);
  });

  it("returns competitive style for compact code with short names", () => {
    const code = `
class Solution {
public:
    int f(vector<int>& a) {
        int n = a.size(), ans = 0;
        for (int i = 0; i < n; ++i) ans += a[i];
        return ans;
    }
};`;

    const result = analyzeCppStyle(code, "cpp", builtInProfiles.competitive);

    expect(result.naming.style).toBe("competitive");
    expect(result.comments.level).toBe("none");
    expect(result.suggestions.some((item) => item.id === "comments-none")).toBe(true);
  });
});
