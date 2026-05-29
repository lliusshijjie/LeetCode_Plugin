import { describe, expect, it } from "vitest";
import { parseAiRewriteResponse } from "../../src/ai/responseParser";

describe("parseAiRewriteResponse", () => {
  it("parses structured JSON rewrite responses", () => {
    const result = parseAiRewriteResponse(
      JSON.stringify({
        rewrittenCode: "class Solution {};",
        changes: [{ type: "rename", description: "rename variable", before: "result", after: "ans", risk: "low" }],
        warnings: ["check diff"],
        riskLevel: "low"
      }),
      "original",
      "cpp",
      "competitive"
    );

    expect(result.ok).toBe(true);
    expect(result.rewrittenCode).toBe("class Solution {};");
    expect(result.changes[0].before).toBe("result");
    expect(result.warnings).toContain("check diff");
  });

  it("extracts JSON from fenced model output", () => {
    const result = parseAiRewriteResponse(
      '```json\n{"rewrittenCode":"int ans = 0;","changes":[],"warnings":[],"riskLevel":"low"}\n```',
      "int result = 0;",
      "cpp",
      "competitive"
    );

    expect(result.ok).toBe(true);
    expect(result.rewrittenCode).toBe("int ans = 0;");
  });

  it("rejects invalid or high-risk responses", () => {
    const invalid = parseAiRewriteResponse("not json", "original", "cpp", "competitive");
    const highRisk = parseAiRewriteResponse(
      '{"rewrittenCode":"changed","changes":[],"warnings":[],"riskLevel":"high"}',
      "original",
      "cpp",
      "competitive"
    );

    expect(invalid.ok).toBe(false);
    expect(invalid.warnings[0]).toContain("无法解析");
    expect(highRisk.ok).toBe(false);
    expect(highRisk.warnings[0]).toContain("高风险");
  });
});
