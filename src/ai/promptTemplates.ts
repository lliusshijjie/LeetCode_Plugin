import type { StyleProfile } from "../types";

export type RewritePrompt = {
  system: string;
  user: string;
};

export function buildRewritePrompt(input: { code: string; language: string; profile: StyleProfile; customPrompt?: string }): RewritePrompt {
  const languageTag = normalizeLanguageTag(input.language);
  const languageDisplayName = getLanguageDisplayName(languageTag);
  const styleInstruction = getPromptStyleInstruction(input.profile);
  const customInstruction = input.customPrompt?.trim()
    ? `\n用户自定义偏好：\n${input.customPrompt.trim()}\n`
    : "";

  return {
    system: [
      "你是一个 LeetCode 代码风格助手，只负责在不改变语义的前提下调整代码表达风格。",
      ...getLanguageSafetyRules(languageTag),
      "不得自动补全完整题解，不得改变算法复杂度，不得改变边界条件。",
      `rewrittenCode 必须是 ${languageDisplayName} 语法，不得混入其他语言语法。`,
      "如果改写风险较高，只给出 warnings，并将 riskLevel 设为 high。",
      "只返回 JSON，不要返回 Markdown、解释文字或代码块。",
      "JSON schema: {\"rewrittenCode\":\"string\",\"changes\":[{\"type\":\"rename|comment|format|structure|other\",\"description\":\"string\",\"before\":\"string\",\"after\":\"string\",\"risk\":\"low|medium|high\"}],\"warnings\":[\"string\"],\"riskLevel\":\"low|medium|high\"}"
    ].join("\n"),
    user: [
      `目标语言：${languageDisplayName}`,
      `目标风格：${input.profile.name}`,
      styleInstruction,
      customInstruction,
      `请确保 rewrittenCode 是完整的 ${languageDisplayName} 可编译代码。`,
      "请把下面代码调整为目标风格，并返回 rewrittenCode、changes、warnings、riskLevel。",
      "代码：",
      input.code
    ].join("\n")
  };
}

export function getPromptStyleInstruction(profile: StyleProfile): string {
  if (profile.id === "competitive") {
    return "竞赛简洁风：变量名可更短，例如 ans、cnt、mp、l、r；减少显然注释；保持代码紧凑；不要拆复杂结构。";
  }
  if (profile.id === "interview-clear") {
    return "面试清晰风：变量名清楚，例如 result、left、right；保留关键思路注释；逻辑步骤易讲解。";
  }
  if (profile.id === "minimal-patch") {
    return "最小改动风：尽量保持用户原始代码结构和变量名，只修正明显冗余、重复、格式不一致或可读性问题；不要主动重构。";
  }
  if (profile.id === "learning-commented") {
    return "学习注释风：保留 LeetCode 函数签名，适度增加解释关键算法思想、数据结构含义和边界条件的注释；不要注释每一行显然代码。";
  }
  if (profile.id === "engineering-readable") {
    return "工程可读风：命名完整，职责清晰，避免晦涩写法，注释解释设计意图而不是显然语句。";
  }

  const parts: string[] = [];
  if (profile.naming.preferShortNames) {
    parts.push("变量名尽量简短，例如 ans、cnt、mp、l、r");
  } else if (profile.naming.preferDescriptiveNames) {
    parts.push("变量名清晰描述用途，例如 result、left、right");
  }
  if (profile.comments.level === "none") {
    parts.push("不添加注释");
  } else if (profile.comments.level === "light") {
    parts.push("只保留关键思路注释");
  } else if (profile.comments.level === "medium") {
    parts.push("适度添加注释解释设计意图");
  } else if (profile.comments.level === "detailed") {
    parts.push("详细注释算法思想和边界条件");
  }
  if (profile.comments.removeObviousComments) {
    parts.push("删除解释显然逻辑的注释");
  }
  if (profile.structure.preferHelperFunctions) {
    parts.push("优先拆分为辅助函数");
  }
  if (profile.structure.preferLambda) {
    parts.push("可以使用 lambda 表达式");
  }
  if (profile.structure.preferEarlyReturn) {
    parts.push("使用提前返回简化嵌套");
  }
  if (profile.formatting.compactBlankLines) {
    parts.push("保持代码紧凑，减少多余空行");
  }
  if (profile.formatting.braceStyle === "next-line") {
    parts.push("大括号另起一行");
  }
  return parts.length > 0 ? parts.join("；") + "。" : "按通用可读规范调整代码风格。";
}

function normalizeLanguageTag(language: string): string {
  const normalized = language.trim().toLowerCase();
  if (normalized === "c++") {
    return "cpp";
  }
  return normalized || "unknown";
}

function getLanguageDisplayName(language: string): string {
  if (language === "cpp") {
    return "C++";
  }
  if (language === "rust") {
    return "Rust";
  }
  if (language === "python") {
    return "Python";
  }
  if (language === "java") {
    return "Java";
  }
  if (language === "javascript") {
    return "JavaScript";
  }
  return language;
}

function getLanguageSafetyRules(language: string): string[] {
  if (language === "cpp") {
    return ["不得修改 class Solution。", "不得修改函数签名、返回类型、参数列表、函数名。"];
  }
  return ["不得修改题目要求的入口函数/方法签名、返回类型、参数列表、函数名。"];
}
