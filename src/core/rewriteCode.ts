import type { CodeChange, RewriteResult, StyleProfile } from "../types";

export function rewriteCode(code: string, language: string, profile: StyleProfile): RewriteResult {
  let rewritten = code;
  const changes: CodeChange[] = [];

  if (profile.comments.removeObviousComments) {
    const next = removeObviousComments(rewritten);
    if (next !== rewritten) {
      changes.push({
        type: "comment",
        description: "删除解释显然逻辑的注释。",
        before: "obvious comments",
        after: "",
        risk: "low"
      });
      rewritten = next;
    }
  }

  if (profile.formatting.compactBlankLines) {
    const next = rewritten.replace(/\n[ \t]*\n[ \t]*\n+/g, "\n\n");
    if (next !== rewritten) {
      changes.push({
        type: "format",
        description: "压缩连续多余空行。",
        before: "multiple blank lines",
        after: "single blank line",
        risk: "low"
      });
      rewritten = next;
    }
  }

  const renamed = applySafeResultRename(rewritten, profile);
  if (renamed.code !== rewritten) {
    changes.push(renamed.change);
    rewritten = renamed.code;
  }

  const localRenamed = applySafeLocalRenames(rewritten, profile);
  if (localRenamed.code !== rewritten) {
    changes.push(...localRenamed.changes);
    rewritten = localRenamed.code;
  }

  return {
    ok: changes.length > 0,
    originalCode: code,
    rewrittenCode: rewritten,
    language,
    profileId: profile.id,
    changes,
    warnings: []
  };
}

function applySafeLocalRenames(code: string, profile: StyleProfile): { code: string; changes: CodeChange[] } {
  if (!profile.naming.preferShortNames) {
    return { code, changes: [] };
  }

  const changes: CodeChange[] = [];
  let rewritten = code;

  const hashMapDeclaration = /\bunordered_map\s*<[^;]+>\s+hashtable\b/;
  if (hashMapDeclaration.test(rewritten) && !/\bmp\b/.test(rewritten)) {
    rewritten = rewritten.replace(/\bhashtable\b/g, "mp");
    changes.push({
      type: "rename",
      description: "将局部哈希表变量 hashtable 改为竞赛风常用命名 mp。",
      before: "hashtable",
      after: "mp",
      risk: "low"
    });
  }

  return { code: rewritten, changes };
}

function removeObviousComments(code: string): string {
  return code
    .split(/\r?\n/)
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith("//")) {
        return true;
      }
      return !/initialize|init|loop|iterate|return|result|answer|遍历|初始化|返回|结果/i.test(trimmed);
    })
    .join("\n");
}

function applySafeResultRename(code: string, profile: StyleProfile): { code: string; change: CodeChange } {
  const target = profile.naming.commonNames.res ?? profile.naming.commonNames.ret ?? profile.naming.commonNames.result;
  if (!target || target === "res") {
    return {
      code,
      change: emptyChange()
    };
  }

  if (/\bans\b/.test(code) || !/\bres\b/.test(code)) {
    return {
      code,
      change: emptyChange()
    };
  }

  return {
    code: code.replace(/\bres\b/g, target),
    change: {
      type: "rename",
      description: `统一结果变量命名为 ${target}。`,
      before: "res",
      after: target,
      risk: "low"
    }
  };
}

function emptyChange(): CodeChange {
  return {
    type: "other",
    description: "",
    before: "",
    after: "",
    risk: "low"
  };
}
