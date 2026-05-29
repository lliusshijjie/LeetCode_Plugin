import { useEffect, useMemo, useState } from "react";
import { analyzeCppStyle } from "../core/analyzeCppStyle";
import { rewriteCodeWithAi } from "../ai/aiRewriteService";
import { getPromptStyleInstruction } from "../ai/promptTemplates";
import { getAiSettings, sanitizeAiSettings, saveAiSettings } from "../ai/settings";
import { getApiPermissionOrigin, prepareAiSettingsSavePayload } from "../ai/settingsForm";
import { createUnifiedDiff } from "../core/diffEngine";
import { formatAiResultAsMarkdown } from "./formatAiResult";
import { Markdown } from "./Markdown";
import { rewriteCode } from "../core/rewriteCode";
import { builtInProfiles, getAllProfiles, getProfileById, isBuiltInProfile, loadCustomProfiles } from "../core/styleProfiles";
import { createMessage } from "../messaging/messages";
import { saveFullscreenViewerPayload } from "../storage/fullscreenViewerStorage";
import { getPopupHistoryState, savePopupHistoryState } from "../storage/popupHistoryStorage";
import { createSnapshot, getLatestSnapshot, saveSnapshot } from "../storage/snapshotStorage";
import { defaultSettings, getSettings, saveSettings } from "../storage/settingsStorage";
import type {
  AssistantMessageType,
  AiSettings,
  CodeStyleAnalysis,
  DiffResult,
  EditorDetectResult,
  GetCodeResponse,
  RewriteResult,
  SafeAiSettings
} from "../types";

type ViewState = "idle" | "loading" | "ready" | "error";

const initialAiForm: AiSettings = {
  enabled: false,
  providerType: "openai-compatible",
  baseUrl: "",
  apiKey: "",
  model: "",
  temperature: 0.2,
  customPrompt: ""
};

export function App() {
  const previewLineLimit = 30;
  const [viewState, setViewState] = useState<ViewState>("idle");
  const [message, setMessage] = useState("正在扫描当前页面");
  const [detectResult, setDetectResult] = useState<EditorDetectResult | undefined>();
  const [code, setCode] = useState("");
  const [analysis, setAnalysis] = useState<CodeStyleAnalysis | undefined>();
  const [rewriteResult, setRewriteResult] = useState<RewriteResult | undefined>();
  const [diffResult, setDiffResult] = useState<DiffResult | undefined>();
  const [diffViewed, setDiffViewed] = useState(false);
  const [profileId, setProfileId] = useState(defaultSettings.defaultProfileId);
  const [showAiSettings, setShowAiSettings] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showFullCodePreview, setShowFullCodePreview] = useState(false);
  const [messageVersion, setMessageVersion] = useState(0);
  const [historyReady, setHistoryReady] = useState(false);
  const [rewriteSource, setRewriteSource] = useState<"local" | "ai" | undefined>();
  const [historyUrl, setHistoryUrl] = useState("");
  const [aiForm, setAiForm] = useState<AiSettings>(initialAiForm);
  const [hasAiKey, setHasAiKey] = useState(false);

  const profile = useMemo(() => getProfileById(profileId), [profileId]);
  const lineCount = code ? code.split(/\r?\n/).length : 0;
  const previewCode = showFullCodePreview
    ? code
    : code
        .split(/\r?\n/)
        .slice(0, previewLineLimit)
        .join("\n");
  const canExpandPreview = lineCount > previewLineLimit && !showFullCodePreview;
  const canAnalyze = detectResult?.found && code.trim().length > 0;
  const canApply = Boolean(rewriteResult?.ok && diffResult?.hasChanges && diffViewed);

  useEffect(() => {
    let disposed = false;
    void initPopupState();
    return () => {
      disposed = true;
    };

    async function initPopupState() {
      try {
        const [settings, tab] = await Promise.all([getSettings(), getActiveTab(), loadCustomProfiles()]);
        if (disposed) {
          return;
        }

        const fallbackProfileId = settings.defaultProfileId;
        const currentUrl = tab?.url && isLeetCodeUrl(tab.url) ? normalizeHistoryUrl(tab.url) : "";
        setHistoryUrl(currentUrl);
        const historyState = currentUrl ? await getPopupHistoryState(currentUrl) : undefined;
        const persistedProfileId = historyState?.profileId?.trim();
        setProfileId(persistedProfileId || fallbackProfileId);

        if (historyState) {
          setViewState(historyState.viewState);
          setMessage(historyState.message);
          setDetectResult(historyState.detectResult);
          setCode(historyState.code);
          setAnalysis(historyState.analysis);
          setRewriteResult(historyState.rewriteResult);
          setDiffResult(historyState.diffResult);
          setDiffViewed(historyState.diffViewed);
        } else {
          void scanPage();
        }
      } catch {
        if (!disposed) {
          void scanPage();
        }
      } finally {
        if (!disposed) {
          setHistoryReady(true);
        }
      }

      if (!disposed) {
        void loadAiSettings();
      }
    }
  }, []);

  useEffect(() => {
    setShowFullCodePreview(false);
  }, [code]);

  useEffect(() => {
    setMessageVersion((current) => current + 1);
  }, [message]);

  useEffect(() => {
    if (!historyReady || !historyUrl) {
      return;
    }
    void savePopupHistoryState(historyUrl, {
      viewState,
      message,
      detectResult,
      code,
      analysis,
      rewriteResult,
      diffResult,
      diffViewed,
      profileId
    });
  }, [historyReady, historyUrl, viewState, message, detectResult, code, analysis, rewriteResult, diffResult, diffViewed, profileId]);

  async function loadAiSettings() {
    try {
      const settings = sanitizeAiSettings(await getAiSettings());
      setAiForm(settings);
      setHasAiKey(settings.hasApiKey);
      setShowApiKey(false);
    } catch {
      setMessage("读取 AI 设置失败。");
    }
  }

  async function scanPage() {
    setViewState("loading");
    setMessage("正在扫描当前页面");
    setAnalysis(undefined);
    setRewriteResult(undefined);
    setDiffResult(undefined);
    setDiffViewed(false);
    setRewriteSource(undefined);

    const tab = await getActiveTab();
    if (!tab?.url || !isLeetCodeUrl(tab.url)) {
      setHistoryUrl("");
      setDetectResult({ found: false, url: tab?.url ?? "" });
      setCode("");
      setViewState("error");
      setMessage("当前页面不是 LeetCode，插件不会读取页面内容。");
      return;
    }
    setHistoryUrl(normalizeHistoryUrl(tab.url));

    const detected = await sendToActiveTab<EditorDetectResult>("DETECT_EDITOR", {});
    setDetectResult(detected);
    if (!detected.found) {
      setCode("");
      setViewState("error");
      setMessage("未检测到 LeetCode 代码编辑器。");
      return;
    }

    const response = await readCode();
    if (!response.ok || !response.code?.trim()) {
      setCode("");
      setViewState("error");
      setMessage(response.error ?? "代码为空，无法继续分析。");
      return;
    }

    setCode(response.code);
    setDetectResult((current) => ({ ...detected, language: response.language ?? current?.language ?? detected.language }));
    setViewState("ready");
    setMessage("已检测到代码编辑器。");
  }

  async function readCode(): Promise<GetCodeResponse> {
    try {
      return await sendToActiveTab<GetCodeResponse>("GET_CODE", {});
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "读取代码失败。" };
    }
  }

  async function handleAnalyze() {
    const fresh = await readCode();
    if (!fresh.ok || !fresh.code?.trim()) {
      setViewState("error");
      setMessage(fresh.error ?? "代码为空，无法分析。");
      return;
    }

    const language = fresh.language ?? detectResult?.language ?? "unknown";
    if (language !== "cpp" && language !== "c++" && language !== "unknown") {
      setViewState("error");
      setMessage("MVP 当前只支持 C++ 风格分析。");
      return;
    }

    setCode(fresh.code);
    setAnalysis(analyzeCppStyle(fresh.code, "cpp", profile));
    setRewriteResult(undefined);
    setDiffResult(undefined);
    setDiffViewed(false);
    setViewState("ready");
    setMessage("分析完成。");
  }

  function handleRewrite() {
    if (!code.trim()) {
      setViewState("error");
      setMessage("代码为空，无法生成建议。");
      return;
    }

    const rewritten = rewriteCode(code, "cpp", profile);
    const diff = createUnifiedDiff(rewritten.originalCode, rewritten.rewrittenCode);
    setRewriteResult(rewritten);
    setDiffResult(diff);
    setDiffViewed(false);
    setRewriteSource("local");
    setMessage(rewritten.ok ? "已生成风格化修改预览。" : "没有可安全自动应用的低风险修改。");
  }

  async function handleAiRewrite() {
    const fresh = await readCode();
    if (!fresh.ok || !fresh.code?.trim()) {
      setViewState("error");
      setMessage(fresh.error ?? "代码为空，无法生成 AI 建议。");
      return;
    }

    const language = fresh.language ?? detectResult?.language ?? "unknown";
    setCode(fresh.code);
    setRewriteSource("ai");
    setMessage("正在请求 AI 模型生成风格化建议。");
    const result = await rewriteCodeWithAi({
      code: fresh.code,
      language,
      profileId: profile.id
    });

    const diff = createUnifiedDiff(result.originalCode, result.rewrittenCode);
    setRewriteResult(result);
    setDiffResult(diff);
    setDiffViewed(false);
    setMessage(result.ok ? "AI 已生成风格化修改预览。" : result.warnings[0] ?? "AI 未生成可应用修改。");
  }

  function handleViewDiff() {
    if (!diffResult?.hasChanges) {
      setMessage("当前没有可展示的 diff。");
      return;
    }
    setDiffViewed(true);
    setMessage("请检查 diff 后再应用。");
  }

  function handleCancelPreview() {
    setRewriteResult(undefined);
    setDiffResult(undefined);
    setDiffViewed(false);
    setRewriteSource(undefined);
    setMessage("已取消修改预览。");
  }

  async function handleApply() {
    if (!rewriteResult?.ok || !detectResult || !diffViewed) {
      setMessage("请先查看 diff，再应用修改。");
      return;
    }

    const current = await readCode();
    if (!current.ok || !current.code) {
      setMessage(current.error ?? "应用前读取当前代码失败。");
      return;
    }

    await saveSnapshot(
      createSnapshot({
        url: detectResult.url,
        problemSlug: detectResult.problemSlug,
        language: current.language ?? "cpp",
        code: current.code
      })
    );

    const response = await sendToActiveTab<GetCodeResponse>("APPLY_CODE", { code: rewriteResult.rewrittenCode });
    if (!response.ok) {
      setMessage(response.error ?? "写回失败，原代码未被覆盖。");
      return;
    }

    setCode(rewriteResult.rewrittenCode);
    setMessage("已写回编辑器，并保存修改前快照。");
  }

  async function handleRestore() {
    if (!detectResult) {
      return;
    }
    const snapshot = await getLatestSnapshot(detectResult.problemSlug, detectResult.url);
    if (!snapshot) {
      setMessage("没有可恢复的快照。");
      return;
    }
    if (!window.confirm("恢复会覆盖当前编辑器内容，是否继续？")) {
      return;
    }

    const response = await sendToActiveTab<GetCodeResponse>("APPLY_CODE", { code: snapshot.code });
    if (!response.ok) {
      setMessage(response.error ?? "快照恢复失败。");
      return;
    }

    setCode(snapshot.code);
    setMessage("已恢复最近一次快照。");
  }

  async function handleProfileChange(nextProfileId: string) {
    setProfileId(nextProfileId);
    const settings = await getSettings();
    await saveSettings({ ...settings, defaultProfileId: nextProfileId });
    setAnalysis(undefined);
    setRewriteResult(undefined);
    setDiffResult(undefined);
    setDiffViewed(false);
  }

  async function handleCopy() {
    if (!rewriteResult?.rewrittenCode) {
      return;
    }
    await navigator.clipboard.writeText(rewriteResult.rewrittenCode);
    setMessage("已复制修改后代码。");
  }

  async function saveAiSettingsFromPopup() {
    let settings: SafeAiSettings;
    try {
      settings = await saveAiSettings(prepareAiSettingsSavePayload(aiForm, hasAiKey));
    } catch {
      setMessage("保存 AI 设置失败。");
      return;
    }

    setAiForm(settings);
    setHasAiKey(settings.hasApiKey);
    setShowApiKey(false);
    setShowAiSettings(false);
    const granted = await requestApiHostPermission(settings.baseUrl);
    setMessage(granted ? "AI 设置已保存。" : "AI 设置已保存，但未获得 API 域名访问权限。");
  }

  async function openFullscreenWindow(mode: "code" | "diff") {
    if (mode === "diff" && !diffResult?.hasChanges) {
      setMessage("当前没有可展示的 diff。");
      return;
    }

    const payload =
      mode === "code"
        ? { mode, code, diffLines: [], createdAt: Date.now() }
        : { mode, code: "", diffLines: diffResult?.lines ?? [], createdAt: Date.now() };
    await saveFullscreenViewerPayload(payload);

    const width = Math.max(1000, Math.min(window.screen.availWidth - 48, 1700));
    const height = Math.max(720, Math.min(window.screen.availHeight - 48, 1200));
    const left = Math.max(0, Math.floor((window.screen.availWidth - width) / 2));
    const top = Math.max(0, Math.floor((window.screen.availHeight - height) / 2));
    const features = `popup=yes,resizable=yes,scrollbars=yes,width=${width},height=${height},left=${left},top=${top}`;
    const opened = window.open(chrome.runtime.getURL("viewer.html"), "leetcode_style_assistant_viewer", features);
    if (!opened) {
      setMessage("打开全屏窗口失败，请检查浏览器弹窗拦截。");
      return;
    }
    setMessage(mode === "code" ? "已打开代码全屏窗口。" : "已打开 Diff 全屏窗口。");
  }

  return (
    <main className="popup-shell">
      <header className="header">
        <div>
          <h1>LeetCode Style Assistant</h1>
          <p key={messageVersion} className="status-message">
            {message}
          </p>
        </div>
        <span className={`status ${viewState}`}>{detectResult?.found ? "Ready" : "Idle"}</span>
      </header>

      <section className="meta-grid">
        <Meta label="站点" value={detectResult?.url ? new URL(detectResult.url).hostname : "未连接"} />
        <Meta label="编辑器" value={detectResult?.editorType ?? "未检测"} />
        <Meta label="语言" value={detectResult?.language ?? "未知"} />
        <Meta label="行数" value={lineCount ? String(lineCount) : "-"} />
      </section>

      <label className="field">
        <span>风格模板</span>
        <div className="profile-select-row">
          <select value={profileId} onChange={(event) => void handleProfileChange(event.target.value)}>
            <optgroup label="内置模板">
            {Object.values(builtInProfiles).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
            </optgroup>
            {getAllProfiles().some((p) => !isBuiltInProfile(p.id)) && (
              <optgroup label="用户定义">
              {getAllProfiles()
                .filter((p) => !isBuiltInProfile(p.id))
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <button className="secondary" onClick={() => chrome.runtime.openOptionsPage()}>
            管理
          </button>
        </div>
        <small>{getPromptStyleInstruction(profile)}</small>
      </label>

      <section className="actions">
        <button onClick={() => void handleAiRewrite()} disabled={!canAnalyze}>
          AI 生成建议
        </button>
        <button onClick={handleViewDiff} disabled={!diffResult?.hasChanges}>
          查看 Diff
        </button>
        <button onClick={() => void handleApply()} disabled={!canApply}>
          应用到编辑器
        </button>
        <button onClick={() => void handleRestore()} disabled={!detectResult?.found}>
          恢复原代码
        </button>
        <button onClick={() => void handleAnalyze()} disabled={!canAnalyze}>
          分析当前代码
        </button>
        <button onClick={handleRewrite} disabled={!analysis}>
          本地生成建议
        </button>
        <button onClick={() => setShowAiSettings((current) => !current)}>AI 设置</button>
        <button onClick={() => void scanPage()}>重新扫描</button>
      </section>

      {showAiSettings && (
        <section className="panel ai-settings-panel">
          <div className="panel-title">
            <h2>AI 模型配置</h2>
            <span>{hasAiKey ? "已保存 API key" : "未配置 API key"}</span>
          </div>
          <label>
            <span>启用 AI 改写</span>
            <input
              type="checkbox"
              checked={aiForm.enabled}
              onChange={(event) => setAiForm((current) => ({ ...current, enabled: event.target.checked }))}
            />
          </label>
          <label>
            <span>Base URL</span>
            <input
              value={aiForm.baseUrl}
              placeholder="https://api.example.com/v1"
              onChange={(event) => setAiForm((current) => ({ ...current, baseUrl: event.target.value }))}
            />
          </label>
          <label>
            <span>API Key</span>
            <div className="api-key-row">
              <input
                value={aiForm.apiKey}
                type={showApiKey ? "text" : "password"}
                placeholder="sk-..."
                onChange={(event) => setAiForm((current) => ({ ...current, apiKey: event.target.value }))}
              />
              <button
                type="button"
                className="icon-button"
                onClick={() => setShowApiKey((current) => !current)}
                title={showApiKey ? "隐藏 API Key" : "显示 API Key"}
                aria-label={showApiKey ? "隐藏 API Key" : "显示 API Key"}
              >
                {showApiKey ? (
                  <svg viewBox="0 0 24 24" className="icon-eye" aria-hidden="true">
                    <path
                      d="M2 12C4.5 7.5 8 5 12 5C16 5 19.5 7.5 22 12C19.5 16.5 16 19 12 19C8 19 4.5 16.5 2 12Z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    />
                    <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M4 20L20 4" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="icon-eye" aria-hidden="true">
                    <path
                      d="M2 12C4.5 7.5 8 5 12 5C16 5 19.5 7.5 22 12C19.5 16.5 16 19 12 19C8 19 4.5 16.5 2 12Z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    />
                    <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                )}
              </button>
            </div>
          </label>
          <label>
            <span>Model</span>
            <input
              value={aiForm.model}
              placeholder="deepseek-chat / gpt-4.1-mini / ..."
              onChange={(event) => setAiForm((current) => ({ ...current, model: event.target.value }))}
            />
          </label>
          <label>
            <span>自定义提示词补充</span>
            <textarea
              value={aiForm.customPrompt ?? ""}
              rows={3}
              placeholder="例如：尽量保留我的变量命名，只压缩明显冗余结构。"
              onChange={(event) => setAiForm((current) => ({ ...current, customPrompt: event.target.value }))}
            />
          </label>
          <button onClick={() => void saveAiSettingsFromPopup()}>保存 AI 设置</button>
        </section>
      )}

      {analysis && (
        <section className="panel">
          <h2>风格分析</h2>
          <div className="analysis-grid">
            <Meta label="命名" value={analysis.naming.style} />
            <Meta label="注释" value={analysis.comments.level} />
            <Meta label="结构" value={analysis.structure.style} />
          </div>
          <ul className="suggestions">
            {analysis.suggestions.map((item) => (
              <li key={item.id}>
                <strong>{item.title}</strong>
                <span>{item.description}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {code && (
        <section className="panel code-preview">
          <div className="panel-title">
            <h2>代码预览</h2>
            <button className="secondary fullscreen-trigger" onClick={() => void openFullscreenWindow("code")}>
              全屏
            </button>
          </div>
          <pre>{previewCode}</pre>
          {canExpandPreview && (
            <button className="preview-expand" onClick={() => setShowFullCodePreview(true)}>
              ...(点击后加载全部代码)
            </button>
          )}
        </section>
      )}

      {rewriteResult && (
        <section className="panel">
          <div className="panel-title">
            <h2>{rewriteSource === "ai" ? "AI 建议" : "修改预览"}</h2>
            <div className="inline-actions">
              <button className="secondary" onClick={() => void handleCopy()} disabled={!rewriteResult.ok}>
                复制结果
              </button>
              <button className="secondary" onClick={handleCancelPreview}>
                取消
              </button>
            </div>
          </div>
          {rewriteSource === "ai" ? (
            <Markdown content={formatAiResultAsMarkdown(rewriteResult)} />
          ) : rewriteResult.changes.length > 0 ? (
            <ul className="changes">
              {rewriteResult.changes.map((change, index) => (
                <li key={`${change.type}-${index}`}>
                  {change.description}
                  <span>{change.risk}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">没有低风险自动改写项。</p>
          )}
        </section>
      )}

      {diffViewed && diffResult?.hasChanges && (
        <section className="panel diff-panel">
          <div className="panel-title">
            <h2>Diff</h2>
            <button className="secondary fullscreen-trigger" onClick={() => void openFullscreenWindow("diff")}>
              全屏
            </button>
          </div>
          <pre>
            {diffResult.lines.map((line, index) => (
              <code key={`${line.type}-${index}`} className={line.type}>
                {line.type === "added" ? "+ " : line.type === "removed" ? "- " : "  "}
                {line.text}
              </code>
            ))}
          </pre>
        </section>
      )}
    </main>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="meta">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

async function getActiveTab(): Promise<chrome.tabs.Tab | undefined> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

async function sendToActiveTab<TResponse>(
  type: AssistantMessageType,
  payload: Record<string, unknown>
): Promise<TResponse> {
  const tab = await getActiveTab();
  if (!tab?.id) {
    throw new Error("No active tab.");
  }

  try {
    return (await chrome.tabs.sendMessage(tab.id, createMessage(type, payload))) as TResponse;
  } catch (error) {
    if (!isMissingReceiverError(error)) {
      throw error;
    }

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["assets/contentScript.js"]
    });
    return (await chrome.tabs.sendMessage(tab.id, createMessage(type, payload))) as TResponse;
  }
}

function isMissingReceiverError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return error.message.includes("Could not establish connection") || error.message.includes("Receiving end does not exist");
}

function isLeetCodeUrl(url: string): boolean {
  const host = new URL(url).hostname;
  return host === "leetcode.cn" || host === "leetcode.com";
}

function normalizeHistoryUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return url;
  }
}

async function requestApiHostPermission(baseUrl: string): Promise<boolean> {
  const origin = getApiPermissionOrigin(baseUrl);
  if (!origin) {
    return true;
  }

  try {
    const alreadyGranted = await chrome.permissions.contains({ origins: [origin] });
    if (alreadyGranted) {
      return true;
    }
    return await chrome.permissions.request({ origins: [origin] });
  } catch {
    return false;
  }
}
