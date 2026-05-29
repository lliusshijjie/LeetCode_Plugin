export type EditorType = "monaco" | "codemirror" | "textarea" | "fallback";

export type EditorDetectResult = {
  found: boolean;
  editorType?: EditorType;
  language?: string;
  url: string;
  problemSlug?: string;
};

export type GetCodeResponse = {
  ok: boolean;
  code?: string;
  language?: string;
  editorType?: string;
  error?: string;
};

export type StyleSuggestion = {
  id: string;
  level: "info" | "warning" | "important";
  title: string;
  description: string;
  before?: string;
  after?: string;
};

export type CodeStyleAnalysis = {
  language: string;
  lineCount: number;
  naming: {
    style: "competitive" | "verbose" | "mixed" | "unknown";
    issues: string[];
  };
  comments: {
    level: "none" | "light" | "heavy" | "template-like";
    issues: string[];
  };
  structure: {
    style: "single-function" | "helper-functions" | "lambda-heavy" | "mixed";
    issues: string[];
  };
  suggestions: StyleSuggestion[];
};

export type CodeChange = {
  type: "rename" | "comment" | "format" | "structure" | "other";
  description: string;
  before: string;
  after: string;
  risk: "low" | "medium" | "high";
};

export type RewriteResult = {
  ok: boolean;
  originalCode: string;
  rewrittenCode: string;
  language: string;
  profileId: string;
  changes: CodeChange[];
  warnings: string[];
};

export type CodeSnapshot = {
  id: string;
  url: string;
  problemSlug?: string;
  language: string;
  code: string;
  createdAt: number;
};

export type StyleProfile = {
  id: string;
  name: string;
  language: "cpp" | "rust" | "python" | "java" | "javascript" | "unknown";
  naming: {
    preferShortNames: boolean;
    preferDescriptiveNames: boolean;
    commonNames: Record<string, string>;
  };
  comments: {
    level: "none" | "light" | "medium" | "detailed";
    removeObviousComments: boolean;
  };
  structure: {
    preferHelperFunctions: boolean;
    preferLambda: boolean;
    preferEarlyReturn: boolean;
  };
  formatting: {
    compactBlankLines: boolean;
    braceStyle: "same-line" | "next-line";
  };
};

export type UserSettings = {
  defaultProfileId: string;
  enableCloudMode: boolean;
  confirmBeforeApply: boolean;
  maxSnapshotsPerProblem: number;
};

export type AiProviderType = "openai-compatible";

export type AiSettings = {
  enabled: boolean;
  providerType: AiProviderType;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  customPrompt?: string;
};

export type SafeAiSettings = AiSettings & {
  hasApiKey: boolean;
};

export type AiRewriteRequest = {
  code: string;
  language: string;
  profileId: string;
};

export type AssistantMessageType =
  | "DETECT_EDITOR"
  | "GET_CODE"
  | "ANALYZE_CODE"
  | "REWRITE_CODE"
  | "APPLY_CODE"
  | "RESTORE_CODE"
  | "AI_REWRITE_CODE"
  | "GET_AI_SETTINGS"
  | "SAVE_AI_SETTINGS";

export type AssistantMessage<TPayload extends Record<string, unknown> = Record<string, unknown>> = {
  type: AssistantMessageType;
  payload: TPayload;
};

export type DiffLine = {
  type: "added" | "removed" | "unchanged";
  text: string;
};

export type DiffResult = {
  hasChanges: boolean;
  lines: DiffLine[];
};
