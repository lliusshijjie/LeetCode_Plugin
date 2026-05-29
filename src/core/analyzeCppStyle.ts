import type { CodeStyleAnalysis, StyleProfile, StyleSuggestion } from "../types";

export function analyzeCppStyle(code: string, language: string, profile: StyleProfile): CodeStyleAnalysis {
  const lines = code.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const identifiers = extractIdentifiers(code);
  const namingIssues = analyzeNamingIssues(identifiers);
  const commentInfo = analyzeComments(code);
  const structureInfo = analyzeStructure(code);
  const formattingIssues = analyzeFormatting(code);

  const suggestions = buildSuggestions({
    namingIssues,
    commentIssues: commentInfo.issues,
    structureIssues: structureInfo.issues,
    formattingIssues,
    profile
  });

  return {
    language,
    lineCount: lines.length,
    naming: {
      style: getNamingStyle(identifiers),
      issues: namingIssues
    },
    comments: {
      level: commentInfo.level,
      issues: commentInfo.issues
    },
    structure: {
      style: structureInfo.style,
      issues: structureInfo.issues
    },
    suggestions
  };
}

function extractIdentifiers(code: string): string[] {
  const withoutStrings = code.replace(/"[^"]*"|'[^']*'/g, " ");
  return Array.from(withoutStrings.matchAll(/\b[A-Za-z_][A-Za-z0-9_]*\b/g), (match) => match[0]).filter(
    (name) => !cppKeywords.has(name)
  );
}

function analyzeNamingIssues(identifiers: string[]): string[] {
  const names = new Set(identifiers);
  const issues: string[] = [];

  if ((names.has("l") || names.has("r")) && (names.has("left") || names.has("right"))) {
    issues.push("短命名 l/r 与描述性命名 left/right 混用。");
  }

  if ([...names].filter((name) => ["ans", "res", "ret", "result"].includes(name)).length > 1) {
    issues.push("结果变量命名 ans/res/ret/result 不统一。");
  }

  if ([...names].some((name) => name.length >= 18)) {
    issues.push("存在过长的局部变量名，刷题场景下可适度压缩。");
  }

  if ([...names].some((name) => /^[a-z]$/.test(name)) && [...names].some((name) => name.length >= 8)) {
    issues.push("短变量名与长描述变量名混用，风格不够稳定。");
  }

  return issues;
}

function getNamingStyle(identifiers: string[]): CodeStyleAnalysis["naming"]["style"] {
  const names = identifiers.filter((name) => !/^[A-Z]/.test(name));
  if (names.length === 0) {
    return "unknown";
  }

  const shortCount = names.filter((name) => name.length <= 3).length;
  const longCount = names.filter((name) => name.length >= 8).length;

  if (shortCount > 0 && longCount > 0) {
    return "mixed";
  }
  if (shortCount >= Math.max(2, longCount * 2)) {
    return "competitive";
  }
  if (longCount > shortCount) {
    return "verbose";
  }
  return "unknown";
}

function analyzeComments(code: string): Pick<CodeStyleAnalysis["comments"], "level" | "issues"> {
  const comments = Array.from(code.matchAll(/\/\/.*|\/\*[\s\S]*?\*\//g), (match) => match[0]);
  const issues: string[] = [];

  if (comments.length === 0) {
    issues.push("代码没有注释；如用于讲解，可保留关键思路注释。");
    return { level: "none", issues };
  }

  const obviousComments = comments.filter((comment) =>
    /initialize|init|loop|iterate|return|result|answer|遍历|初始化|返回|结果/i.test(comment)
  );

  if (obviousComments.length > 0) {
    issues.push("存在解释显然逻辑的模板化注释。");
    return { level: "template-like", issues };
  }

  if (comments.length >= 5) {
    issues.push("注释密度偏高，可能影响刷题代码扫描效率。");
    return { level: "heavy", issues };
  }

  return { level: "light", issues };
}

function analyzeStructure(code: string): Pick<CodeStyleAnalysis["structure"], "style" | "issues"> {
  const functionMatches = Array.from(
    code.matchAll(/\b(?:int|long|bool|void|double|vector<[^>]+>|string)\s+[A-Za-z_][A-Za-z0-9_]*\s*\([^;]*\)\s*\{/g)
  );
  const lambdaCount = (code.match(/\[[^\]]*\]\s*\([^)]*\)\s*\{/g) ?? []).length;
  const issues: string[] = [];

  if (lambdaCount >= 2) {
    issues.push("lambda 使用较多，建议确认是否符合目标风格。");
    return { style: "lambda-heavy", issues };
  }

  if (functionMatches.length >= 2) {
    issues.push("存在 helper 函数拆分。");
    return { style: "helper-functions", issues };
  }

  if (functionMatches.length === 1) {
    issues.push("主要逻辑集中在单个函数中。");
    return { style: "single-function", issues };
  }

  return { style: "mixed", issues };
}

function analyzeFormatting(code: string): string[] {
  const issues: string[] = [];
  if (/\n\s*\n\s*\n/.test(code)) {
    issues.push("存在连续多余空行。");
  }
  if (/\)\s*\n\s*\{/.test(code)) {
    issues.push("大括号换行风格与 LeetCode 常见 C++ 模板不一致。");
  }
  return issues;
}

function buildSuggestions(input: {
  namingIssues: string[];
  commentIssues: string[];
  structureIssues: string[];
  formattingIssues: string[];
  profile: StyleProfile;
}): StyleSuggestion[] {
  const suggestions: StyleSuggestion[] = [];

  if (input.namingIssues.length > 0) {
    suggestions.push({
      id: "naming-consistency",
      level: "warning",
      title: "统一变量命名",
      description: input.namingIssues[0]
    });
  }

  if (input.commentIssues.length > 0) {
    suggestions.push({
      id: input.commentIssues[0].includes("没有注释") ? "comments-none" : "comments-cleanup",
      level: "info",
      title: "调整注释密度",
      description: input.commentIssues[0]
    });
  }

  if (input.structureIssues.length > 0) {
    suggestions.push({
      id: "structure-style",
      level: "info",
      title: "确认结构风格",
      description: input.structureIssues[0]
    });
  }

  if (input.formattingIssues.length > 0) {
    suggestions.push({
      id: "formatting-cleanup",
      level: "info",
      title: "清理格式",
      description: input.formattingIssues[0]
    });
  }

  if (input.profile.naming.preferShortNames) {
    suggestions.push({
      id: "profile-competitive",
      level: "info",
      title: "目标风格：竞赛简洁",
      description: "可优先使用 ans、l、r 等常见刷题变量名，但应保持全文一致。"
    });
  } else {
    suggestions.push({
      id: "profile-readable",
      level: "info",
      title: "目标风格：清晰可读",
      description: "可优先使用 result、left、right 等描述性变量名。"
    });
  }

  return suggestions.slice(0, 5);
}

const cppKeywords = new Set([
  "alignas",
  "alignof",
  "and",
  "auto",
  "bool",
  "break",
  "case",
  "catch",
  "char",
  "class",
  "const",
  "continue",
  "decltype",
  "default",
  "delete",
  "do",
  "double",
  "else",
  "enum",
  "explicit",
  "false",
  "float",
  "for",
  "friend",
  "if",
  "inline",
  "int",
  "long",
  "namespace",
  "new",
  "noexcept",
  "nullptr",
  "operator",
  "private",
  "protected",
  "public",
  "return",
  "short",
  "signed",
  "sizeof",
  "static",
  "string",
  "struct",
  "switch",
  "template",
  "this",
  "throw",
  "true",
  "try",
  "typedef",
  "typename",
  "using",
  "vector",
  "void",
  "while"
]);
