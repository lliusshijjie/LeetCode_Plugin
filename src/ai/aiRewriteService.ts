import { getProfileById } from "../core/styleProfiles";
import type { AiRewriteRequest, RewriteResult } from "../types";
import { callOpenAiCompatible } from "./providers/openAiCompatibleProvider";
import { buildRewritePrompt } from "./promptTemplates";
import { parseAiRewriteResponse } from "./responseParser";
import { getAiSettings } from "./settings";

export async function rewriteCodeWithAi(request: AiRewriteRequest): Promise<RewriteResult> {
  const settings = await getAiSettings();
  const profile = getProfileById(request.profileId);

  if (!settings.enabled) {
    return failed(request, "AI rewrite is disabled.");
  }
  if (!settings.baseUrl || !settings.apiKey || !settings.model) {
    return failed(request, "AI provider settings are incomplete.");
  }

  try {
    const prompt = buildRewritePrompt({
      code: request.code,
      language: request.language,
      profile,
      customPrompt: settings.customPrompt
    });
    const content = await callOpenAiCompatible({ settings, prompt });
    return parseAiRewriteResponse(content, request.code, request.language, profile.id);
  } catch (error) {
    return failed(request, error instanceof Error ? error.message : "AI rewrite failed.");
  }
}

function failed(request: AiRewriteRequest, warning: string): RewriteResult {
  return {
    ok: false,
    originalCode: request.code,
    rewrittenCode: request.code,
    language: request.language,
    profileId: request.profileId,
    changes: [],
    warnings: [warning]
  };
}
