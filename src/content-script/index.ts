const CONTENT_SOURCE = "leetcode-style-assistant-content";
const INJECTED_SOURCE = "leetcode-style-assistant-injected";

type AssistantMessage = {
  type: string;
  payload: Record<string, unknown>;
};

type InjectedResponse = {
  ok: boolean;
  code?: string;
  language?: string;
  editorType?: string;
  error?: string;
};

chrome.runtime.onMessage.addListener((message: AssistantMessage, _sender, sendResponse) => {
  if (!message || typeof message.type !== "string" || typeof message.payload !== "object" || message.payload === null) {
    sendResponse({ ok: false, error: "Invalid message." });
    return false;
  }

  void handleMessage(message).then(sendResponse);
  return true;
});

async function handleMessage(message: AssistantMessage): Promise<unknown> {
  switch (message.type) {
    case "DETECT_EDITOR":
      return detectEditor();
    case "GET_CODE":
      return getCode();
    case "APPLY_CODE":
      return applyCode(String(message.payload.code ?? ""));
    default:
      return { ok: false, error: "Unknown message type." };
  }
}

function detectEditor() {
  const url = location.href;
  const problemSlug = getProblemSlug(url);
  const editorType = detectEditorType();

  return {
    found: isLeetCodeUrl(url) && Boolean(editorType),
    editorType,
    language: detectLanguage(),
    url,
    problemSlug
  };
}

async function getCode(): Promise<InjectedResponse> {
  await ensureInjected();
  const injected = await requestInjected("GET_EDITOR_CODE", {});
  if (injected.ok && typeof injected.code === "string") {
    return injected;
  }

  const textarea = getReadableEditorTextarea();
  if (textarea?.value) {
    return { ok: true, code: textarea.value, language: detectLanguage(), editorType: "textarea" };
  }

  const viewLines = Array.from(document.querySelectorAll<HTMLElement>(".monaco-editor .view-lines .view-line"))
    .map((line) => normalizeCodeText(line.innerText))
    .join("\n");
  if (viewLines.trim()) {
    return { ok: true, code: viewLines, language: detectLanguage(), editorType: "fallback" };
  }

  return { ok: false, error: injected.error ?? "Unable to read editor code." };
}

async function applyCode(code: string): Promise<InjectedResponse> {
  if (!code.trim()) {
    return { ok: false, error: "Code is empty." };
  }

  await ensureInjected();
  const injected = await requestInjected("APPLY_EDITOR_CODE", { code });
  if (injected.ok) {
    return injected;
  }

  const textarea = getWritableEditorTextarea();
  if (textarea) {
    textarea.value = code;
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.dispatchEvent(new Event("change", { bubbles: true }));
    return {
      ok: textarea.value === code,
      code: textarea.value,
      language: detectLanguage(),
      editorType: "textarea",
      error: textarea.value === code ? undefined : "Textarea write verification failed."
    };
  }

  return { ok: false, error: injected.error ?? "Unable to write code back to editor." };
}

function detectEditorType(): "monaco" | "codemirror" | "textarea" | "fallback" | undefined {
  if (document.querySelector(".monaco-editor")) {
    return "monaco";
  }
  if (document.querySelector(".CodeMirror, .cm-editor")) {
    return "codemirror";
  }
  if (getReadableEditorTextarea()) {
    return "textarea";
  }
  if (document.querySelector(".view-lines .view-line, pre code")) {
    return "fallback";
  }
  return undefined;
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

function normalizeCodeText(text: string): string {
  return text.replace(/\u00a0/g, " ");
}

function detectLanguage(): string {
  const candidates = [
    document.querySelector<HTMLElement>("[data-cy='lang-select']")?.innerText,
    document.querySelector<HTMLElement>("[data-e2e-locator='console-select-language']")?.innerText,
    document.querySelector<HTMLElement>("button[aria-haspopup='listbox']")?.innerText
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (candidates.includes("c++") || candidates.includes("cpp")) {
    return "cpp";
  }
  if (candidates.includes("java")) {
    return "java";
  }
  if (candidates.includes("python")) {
    return "python";
  }
  if (candidates.includes("rust")) {
    return "rust";
  }
  return "unknown";
}

function getProblemSlug(url: string): string | undefined {
  return new URL(url).pathname.match(/\/problems\/([^/]+)/)?.[1];
}

function isLeetCodeUrl(url: string): boolean {
  const host = new URL(url).hostname;
  return host === "leetcode.cn" || host === "leetcode.com";
}

async function ensureInjected(): Promise<void> {
  if (document.documentElement.dataset.lcStyleAssistantInjected === "true") {
    return;
  }

  document.documentElement.dataset.lcStyleAssistantInjected = "true";
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = chrome.runtime.getURL("assets/injected.js");
    script.onload = () => {
      script.remove();
      resolve();
    };
    script.onerror = () => reject(new Error("Failed to inject page script."));
    (document.head || document.documentElement).appendChild(script);
  });
}

function requestInjected(type: string, payload: Record<string, unknown>): Promise<InjectedResponse> {
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return new Promise((resolve) => {
    const timeout = window.setTimeout(() => {
      window.removeEventListener("message", onMessage);
      resolve({ ok: false, error: "Injected script timed out." });
    }, 2000);

    function onMessage(event: MessageEvent) {
      if (event.source !== window) {
        return;
      }
      const data = event.data;
      if (!data || data.source !== INJECTED_SOURCE || data.requestId !== requestId) {
        return;
      }

      window.clearTimeout(timeout);
      window.removeEventListener("message", onMessage);
      resolve(data.payload as InjectedResponse);
    }

    window.addEventListener("message", onMessage);
    window.postMessage({ source: CONTENT_SOURCE, requestId, type, payload }, "*");
  });
}

export {};
