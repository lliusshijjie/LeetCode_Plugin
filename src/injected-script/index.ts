const CONTENT_SOURCE = "leetcode-style-assistant-content";
const INJECTED_SOURCE = "leetcode-style-assistant-injected";

type MonacoModel = {
  getValue: () => string;
  setValue: (value: string) => void;
  getLanguageId?: () => string;
};

type MonacoGlobal = {
  editor?: {
    getModels?: () => MonacoModel[];
  };
};

type AssistantWindow = Window & {
  monaco?: MonacoGlobal;
  __lcStyleAssistantInjected?: boolean;
};

const pageWindow = window as AssistantWindow;

if (!pageWindow.__lcStyleAssistantInjected) {
  pageWindow.__lcStyleAssistantInjected = true;
  window.addEventListener("message", handleMessage);
}

function handleMessage(event: MessageEvent) {
  if (event.source !== window) {
    return;
  }

  const data = event.data;
  if (!data || data.source !== CONTENT_SOURCE || typeof data.type !== "string" || typeof data.requestId !== "string") {
    return;
  }

  if (data.type === "GET_EDITOR_CODE") {
    respond(data.requestId, getEditorCode());
    return;
  }

  if (data.type === "APPLY_EDITOR_CODE") {
    respond(data.requestId, applyEditorCode(String(data.payload?.code ?? "")));
  }
}

function getEditorCode() {
  const model = getMonacoModel();
  if (model) {
    return {
      ok: true,
      code: model.getValue(),
      language: normalizeLanguage(model.getLanguageId?.() ?? "unknown"),
      editorType: "monaco"
    };
  }

  const textarea = getReadableEditorTextarea();
  if (textarea?.value) {
    return { ok: true, code: textarea.value, language: "unknown", editorType: "textarea" };
  }

  return { ok: false, error: "Monaco model is unavailable." };
}

function applyEditorCode(code: string) {
  const model = getMonacoModel();
  if (model) {
    model.setValue(code);
    document.dispatchEvent(new Event("input", { bubbles: true }));
    document.dispatchEvent(new Event("change", { bubbles: true }));
    const verified = model.getValue() === code;
    return {
      ok: verified,
      code: model.getValue(),
      language: normalizeLanguage(model.getLanguageId?.() ?? "unknown"),
      editorType: "monaco",
      error: verified ? undefined : "Write verification failed."
    };
  }

  const textarea = getWritableEditorTextarea();
  if (textarea) {
    textarea.value = code;
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.dispatchEvent(new Event("change", { bubbles: true }));
    return { ok: textarea.value === code, code: textarea.value, language: "unknown", editorType: "textarea" };
  }

  return { ok: false, error: "No writable editor was found." };
}

function getMonacoModel(): MonacoModel | undefined {
  const models = pageWindow.monaco?.editor?.getModels?.();
  return models?.find((model) => typeof model.getValue === "function" && model.getValue().trim().length > 0) ?? models?.[0];
}

function getReadableEditorTextarea(): HTMLTextAreaElement | null {
  return document.querySelector<HTMLTextAreaElement>(
    ".monaco-editor textarea.ime-text-area, .cm-editor textarea, textarea[data-gramm='false']:not([placeholder])"
  );
}

function getWritableEditorTextarea(): HTMLTextAreaElement | null {
  return document.querySelector<HTMLTextAreaElement>(
    ".cm-editor textarea:not([readonly]), textarea[data-gramm='false']:not([placeholder]):not([readonly]):not([aria-hidden='true'])"
  );
}

function normalizeLanguage(language: string): string {
  const lower = language.toLowerCase();
  if (lower === "cpp" || lower === "c++") {
    return "cpp";
  }
  return lower;
}

function respond(requestId: string, payload: Record<string, unknown>) {
  window.postMessage({ source: INJECTED_SOURCE, requestId, payload }, "*");
}

export {};
