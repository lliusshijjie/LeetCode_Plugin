import type { CodeChange, RewriteResult } from "../types";

type RawAiRewriteResponse = {
  rewrittenCode?: unknown;
  changes?: unknown;
  warnings?: unknown;
  riskLevel?: unknown;
};

export function parseAiRewriteResponse(
  content: string,
  originalCode: string,
  language: string,
  profileId: string
): RewriteResult {
  const parsed = parseJsonObject(content);
  if (!parsed) {
    return failedResult(originalCode, language, profileId, "无法解析 AI 返回结果，请检查模型是否按 JSON 格式输出。");
  }

  const riskLevel = parsed.riskLevel === "low" || parsed.riskLevel === "medium" || parsed.riskLevel === "high" ? parsed.riskLevel : "high";
  if (riskLevel === "high") {
    return failedResult(originalCode, language, profileId, "AI 返回结果被标记为高风险，已禁止直接应用。");
  }

  if (typeof parsed.rewrittenCode !== "string" || parsed.rewrittenCode.trim().length === 0) {
    return failedResult(originalCode, language, profileId, "AI 返回结果缺少 rewrittenCode。");
  }

  const changes = normalizeChanges(parsed.changes);
  const warnings = Array.isArray(parsed.warnings) ? parsed.warnings.filter((item): item is string => typeof item === "string") : [];

  return {
    ok: parsed.rewrittenCode !== originalCode,
    originalCode,
    rewrittenCode: parsed.rewrittenCode,
    language,
    profileId,
    changes,
    warnings
  };
}

function parseJsonObject(content: string): RawAiRewriteResponse | undefined {
  const trimmed = content.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  const candidate = fenced ?? trimmed;

  try {
    const parsed = JSON.parse(candidate) as unknown;
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as RawAiRewriteResponse;
    }
  } catch {
    return undefined;
  }

  return undefined;
}

function normalizeChanges(value: unknown): CodeChange[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null && !Array.isArray(item))
    .map((item) => ({
      type: normalizeChangeType(item.type),
      description: typeof item.description === "string" ? item.description : "AI style rewrite",
      before: typeof item.before === "string" ? item.before : "",
      after: typeof item.after === "string" ? item.after : "",
      risk: normalizeRisk(item.risk)
    }));
}

function normalizeChangeType(value: unknown): CodeChange["type"] {
  return value === "rename" || value === "comment" || value === "format" || value === "structure" || value === "other"
    ? value
    : "other";
}

function normalizeRisk(value: unknown): CodeChange["risk"] {
  return value === "low" || value === "medium" || value === "high" ? value : "medium";
}

function failedResult(originalCode: string, language: string, profileId: string, warning: string): RewriteResult {
  return {
    ok: false,
    originalCode,
    rewrittenCode: originalCode,
    language,
    profileId,
    changes: [],
    warnings: [warning]
  };
}
