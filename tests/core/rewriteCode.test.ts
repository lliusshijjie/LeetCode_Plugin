import { describe, expect, it } from "vitest";
import { rewriteCode } from "../../src/core/rewriteCode";
import { builtInProfiles } from "../../src/core/styleProfiles";

describe("rewriteCode", () => {
  it("performs only low-risk formatting and naming rewrites", () => {
    const code = `
class Solution {
public:
    int maxSubArray(vector<int>& nums) {
        // initialize result
        int res = 0;


        for (int i = 0; i < nums.size(); ++i) {
            res += nums[i];
        }
        return res;
    }
};`;

    const result = rewriteCode(code, "cpp", builtInProfiles.competitive);

    expect(result.ok).toBe(true);
    expect(result.rewrittenCode).toContain("class Solution");
    expect(result.rewrittenCode).toContain("int maxSubArray(vector<int>& nums)");
    expect(result.rewrittenCode).not.toContain("initialize result");
    expect(result.rewrittenCode).not.toContain("\n\n\n");
    expect(result.rewrittenCode).toContain("int ans = 0;");
    expect(result.changes.every((change) => change.risk === "low")).toBe(true);
  });

  it("does not create fake changes when code is already unchanged", () => {
    const code = "class Solution {\npublic:\n    int f() {\n        return 0;\n    }\n};";
    const result = rewriteCode(code, "cpp", builtInProfiles.competitive);

    expect(result.ok).toBe(false);
    expect(result.changes).toHaveLength(0);
    expect(result.rewrittenCode).toBe(code);
  });

  it("renames local unordered_map hashtable variables to mp for competitive style", () => {
    const code = `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        unordered_map<int, int> hashtable;
        auto it = hashtable.find(target - nums[0]);
        hashtable[nums[0]] = 0;
        return {};
    }
};`;

    const result = rewriteCode(code, "cpp", builtInProfiles.competitive);

    expect(result.ok).toBe(true);
    expect(result.rewrittenCode).toContain("unordered_map<int, int> mp;");
    expect(result.rewrittenCode).toContain("auto it = mp.find(target - nums[0]);");
    expect(result.rewrittenCode).toContain("mp[nums[0]] = 0;");
    expect(result.rewrittenCode).toContain("vector<int> twoSum(vector<int>& nums, int target)");
    expect(result.changes.some((change) => change.type === "rename" && change.before === "hashtable")).toBe(true);
  });
});
