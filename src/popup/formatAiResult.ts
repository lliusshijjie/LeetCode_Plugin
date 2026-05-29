import type { RewriteResult } from "../types";

export function formatAiResultAsMarkdown(result: RewriteResult): string {
  const lines: string[] = [];

  lines.push("### AI 改写结果");
  lines.push("");

  if (result.ok && result.changes.length > 0) {
    lines.push("**状态**: 成功 (" + result.changes.length + " 处变更)");
  } else if (result.ok) {
    lines.push("**状态**: 成功 (代码已生成)");
  } else {
    lines.push("**状态**: " + (result.warnings[0] ?? "未成功"));
  }
  lines.push("");

  if (result.rewrittenCode) {
    const lang = result.language || "";
    lines.push("#### 改写后代码");
    lines.push("");
    lines.push("```" + lang);
    lines.push(result.rewrittenCode);
    lines.push("```");
    lines.push("");
  }

  if (result.changes.length > 0) {
    lines.push("#### 变更详情");
    lines.push("");
    for (const c of result.changes) {
      lines.push("- **[" + c.type + "]** " + c.description + " (风险: " + c.risk + ")");
    }
    lines.push("");
  }

  if (result.warnings.length > 0 && result.ok) {
    lines.push("#### 警告");
    lines.push("");
    for (const w of result.warnings) {
      lines.push("- " + w);
    }
    lines.push("");
  }

  return lines.join("\n");
}
