import { describe, expect, it } from "vitest";
import { buildRewritePrompt, getPromptStyleInstruction } from "../../src/ai/promptTemplates";
import { builtInProfiles } from "../../src/core/styleProfiles";

describe("buildRewritePrompt", () => {
  it("builds a competitive prompt with safety constraints and JSON output", () => {
    const prompt = buildRewritePrompt({
      code: "class Solution { public: int f() { return 0; } };",
      language: "cpp",
      profile: builtInProfiles.competitive
    });

    expect(prompt.system).toContain("代码风格助手");
    expect(prompt.system).toContain("不得修改 class Solution");
    expect(prompt.system).toContain("不得修改函数签名");
    expect(prompt.system).toContain("rewrittenCode 必须是 C++ 语法");
    expect(prompt.system).toContain("只返回 JSON");
    expect(prompt.user).toContain("竞赛简洁风");
    expect(prompt.user).toContain("rewrittenCode");
    expect(prompt.user).toContain("class Solution");
  });

  it("uses detected rust language constraints", () => {
    const prompt = buildRewritePrompt({
      code: "impl Solution { pub fn two_sum(nums: Vec<i32>, target: i32) -> Vec<i32> { vec![] } }",
      language: "rust",
      profile: builtInProfiles.competitive
    });

    expect(prompt.system).toContain("rewrittenCode 必须是 Rust 语法");
    expect(prompt.system).toContain("不得修改题目要求的入口函数/方法签名");
    expect(prompt.user).toContain("目标语言：Rust");
    expect(prompt.system).not.toContain("不得修改 class Solution");
  });

  it("provides distinct prompts for each supported user need", () => {
    const instructions = Object.values(builtInProfiles).map((profile) => getPromptStyleInstruction(profile));

    expect(instructions).toHaveLength(5);
    expect(new Set(instructions).size).toBe(5);
    expect(getPromptStyleInstruction(builtInProfiles.minimalPatch)).toContain("最小改动");
    expect(getPromptStyleInstruction(builtInProfiles.learningCommented)).toContain("学习注释");
  });
});
