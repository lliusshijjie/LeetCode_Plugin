import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { getPromptStyleInstruction } from "../ai/promptTemplates";
import { getAiSettings, sanitizeAiSettings, saveAiSettings } from "../ai/settings";
import { getApiPermissionOrigin, prepareAiSettingsSavePayload } from "../ai/settingsForm";
import { builtInProfiles, deleteCustomProfile, isBuiltInProfile, loadCustomProfiles, saveCustomProfile } from "../core/styleProfiles";
import type { AiSettings, SafeAiSettings, StyleProfile } from "../types";
import "./styles.css";

const initialForm: AiSettings = {
  enabled: false,
  providerType: "openai-compatible",
  baseUrl: "",
  apiKey: "",
  model: "",
  temperature: 0.2,
  customPrompt: ""
};

const emptyProfileDraft: StyleProfile = {
  id: "",
  name: "",
  language: "cpp",
  naming: { preferShortNames: false, preferDescriptiveNames: true, commonNames: {} },
  comments: { level: "light", removeObviousComments: true },
  structure: { preferHelperFunctions: false, preferLambda: false, preferEarlyReturn: true },
  formatting: { compactBlankLines: true, braceStyle: "same-line" }
};

function OptionsApp() {
  const [form, setForm] = useState<AiSettings>(initialForm);
  const [status, setStatus] = useState("正在读取设置");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);

  const [customProfiles, setCustomProfiles] = useState<StyleProfile[]>([]);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [showAddForm, setShowAddForm] = useState(false);
  const [formDraft, setFormDraft] = useState<StyleProfile>({ ...emptyProfileDraft });
  const showProfileForm = showAddForm || editingId !== undefined;

  useEffect(() => {
    void loadAll();
  }, []);

  async function loadAll() {
    await loadCustomProfiles();
    setCustomProfiles(Object.values(await getCustomProfilesFromStorage()));
    await loadSettings();
  }

  async function getCustomProfilesFromStorage(): Promise<Record<string, StyleProfile>> {
    const result = await chrome.storage.local.get("customProfiles");
    return (result["customProfiles"] as Record<string, StyleProfile>) ?? {};
  }

  async function loadSettings() {
    try {
      const settings = sanitizeAiSettings(await getAiSettings());
      setForm(settings);
      setHasApiKey(settings.hasApiKey);
      setShowApiKey(false);
      setStatus(settings.hasApiKey ? "已保存 API key" : "尚未配置 API key");
    } catch {
      setStatus("读取 AI 设置失败");
    }
  }

  async function save() {
    let settings: SafeAiSettings;
    try {
      settings = await saveAiSettings(prepareAiSettingsSavePayload(form, hasApiKey));
    } catch {
      setStatus("保存失败");
      return;
    }

    setForm(settings);
    setHasApiKey(settings.hasApiKey);
    setShowApiKey(false);
    const granted = await requestApiHostPermission(settings.baseUrl);
    setStatus(granted ? "设置已保存" : "设置已保存，但未获得 API 域名访问权限");
  }

  function startAddProfile() {
    setEditingId(undefined);
    setFormDraft({ ...emptyProfileDraft });
    setShowAddForm(true);
  }

  function startEditProfile(profile: StyleProfile) {
    setShowAddForm(false);
    setFormDraft({ ...profile });
    setEditingId(profile.id);
  }

  function cancelProfileForm() {
    setShowAddForm(false);
    setEditingId(undefined);
  }

  async function handleSaveProfile() {
    const id = editingId ?? `custom-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const profile: StyleProfile = { ...formDraft, id };
    await saveCustomProfile(profile);
    setCustomProfiles(Object.values(await getCustomProfilesFromStorage()));
    cancelProfileForm();
  }

  async function handleDeleteProfile(id: string) {
    if (!window.confirm("确定删除此风格模板？")) return;
    await deleteCustomProfile(id);
    setCustomProfiles(Object.values(await getCustomProfilesFromStorage()));
  }

  return (
    <main className="options-shell">
      <header>
        <h1>AI 模型设置</h1>
        <p>{status}</p>
      </header>

      <label>
        <span>启用 AI 改写</span>
        <input
          type="checkbox"
          checked={form.enabled}
          onChange={(event) => setForm((current) => ({ ...current, enabled: event.target.checked }))}
        />
      </label>

      <label>
        <span>Base URL</span>
        <input
          value={form.baseUrl}
          placeholder="https://api.example.com/v1"
          onChange={(event) => setForm((current) => ({ ...current, baseUrl: event.target.value }))}
        />
      </label>

      <label>
        <span>API Key</span>
        <div className="api-key-row">
          <input
            value={form.apiKey}
            type={showApiKey ? "text" : "password"}
            placeholder="sk-..."
            onChange={(event) => setForm((current) => ({ ...current, apiKey: event.target.value }))}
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
          value={form.model}
          placeholder="deepseek-chat / gpt-4.1-mini / ..."
          onChange={(event) => setForm((current) => ({ ...current, model: event.target.value }))}
        />
      </label>

      <label>
        <span>Temperature</span>
        <input
          value={form.temperature}
          type="number"
          min="0"
          max="1"
          step="0.1"
          onChange={(event) => setForm((current) => ({ ...current, temperature: Number(event.target.value) }))}
        />
      </label>

      <label>
        <span>自定义提示词补充</span>
        <textarea
          value={form.customPrompt ?? ""}
          rows={5}
          placeholder="例如：尽量保留我的变量命名，只压缩明显冗余结构。"
          onChange={(event) => setForm((current) => ({ ...current, customPrompt: event.target.value }))}
        />
      </label>

      {/* 风格模板管理 */}
      <section className="profile-manager">
        <h2>风格模板管理</h2>
        {customProfiles.length === 0 && !showProfileForm && (
          <p className="empty-hint">暂无自定义模板，点击下方按钮创建。</p>
        )}
        {customProfiles.map((p) => (
          <article key={p.id} className="profile-card">
            <div>
              <h3>{p.name}</h3>
              <p>{getPromptStyleInstruction(p)}</p>
            </div>
            <div className="profile-card-actions">
              <button className="secondary" onClick={() => startEditProfile(p)}>编辑</button>
              <button className="secondary danger" onClick={() => void handleDeleteProfile(p.id)}>删除</button>
            </div>
          </article>
        ))}
        {showProfileForm && (
          <div className="profile-editor">
            <h3>{editingId ? '编辑模板' : '新增模板'}</h3>
            <label>
              <span>模板名称</span>
              <input
                value={formDraft.name}
                placeholder="我的风格"
                onChange={(e) => setFormDraft((d) => ({ ...d, name: e.target.value }))}
              />
            </label>
            <div className="form-row">
              <label>
                <span>命名偏好</span>
                <select
                  value={formDraft.naming.preferShortNames ? 'short' : formDraft.naming.preferDescriptiveNames ? 'descriptive' : 'neutral'}
                  onChange={(e) => {
                    const v = e.target.value;
                    setFormDraft((d) => ({ ...d, naming: { ...d.naming, preferShortNames: v === 'short', preferDescriptiveNames: v === 'descriptive' } }));
                  }}
                >
                  <option value="short">简短 (ans, l, r)</option>
                  <option value="descriptive">描述性 (result, left, right)</option>
                  <option value="neutral">不偏好</option>
                </select>
              </label>
              <label>
                <span>注释级别</span>
                <select
                  value={formDraft.comments.level}
                  onChange={(e) => setFormDraft((d) => ({ ...d, comments: { ...d.comments, level: e.target.value as StyleProfile['comments']['level'] } }))}
                >
                  <option value="none">无</option>
                  <option value="light">少量</option>
                  <option value="medium">适中</option>
                  <option value="detailed">详细</option>
                </select>
              </label>
            </div>
            <div className="form-row">
              <label>
                <span>大括号风格</span>
                <select
                  value={formDraft.formatting.braceStyle}
                  onChange={(e) => setFormDraft((d) => ({ ...d, formatting: { ...d.formatting, braceStyle: e.target.value as 'same-line' | 'next-line' } }))}
                >
                  <option value="same-line">同行</option>
                  <option value="next-line">下一行</option>
                </select>
              </label>
            </div>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={formDraft.comments.removeObviousComments}
                onChange={(e) => setFormDraft((d) => ({ ...d, comments: { ...d.comments, removeObviousComments: e.target.checked } }))}
              />
              <span>删除显然注释</span>
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={formDraft.structure.preferHelperFunctions}
                onChange={(e) => setFormDraft((d) => ({ ...d, structure: { ...d.structure, preferHelperFunctions: e.target.checked } }))}
              />
              <span>优先辅助函数</span>
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={formDraft.structure.preferLambda}
                onChange={(e) => setFormDraft((d) => ({ ...d, structure: { ...d.structure, preferLambda: e.target.checked } }))}
              />
              <span>允许 Lambda</span>
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={formDraft.structure.preferEarlyReturn}
                onChange={(e) => setFormDraft((d) => ({ ...d, structure: { ...d.structure, preferEarlyReturn: e.target.checked } }))}
              />
              <span>提前返回</span>
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={formDraft.formatting.compactBlankLines}
                onChange={(e) => setFormDraft((d) => ({ ...d, formatting: { ...d.formatting, compactBlankLines: e.target.checked } }))}
              />
              <span>压缩空行</span>
            </label>
            <div className="form-actions">
              <button onClick={() => void handleSaveProfile()}>保存</button>
              <button className="secondary" onClick={cancelProfileForm}>取消</button>
            </div>
          </div>
        )}
        {!showProfileForm && (
          <button onClick={startAddProfile}>+ 新增模板</button>
        )}
      </section>

      <section className="prompt-list">
        <h2>内置风格提示词</h2>
        {Object.values(builtInProfiles).map((profile) => (
          <article key={profile.id}>
            <h3>{profile.name}</h3>
            <p>{getPromptStyleInstruction(profile)}</p>
          </article>
        ))}
      </section>

      <button onClick={() => void save()}>保存设置</button>
    </main>
  );
}

async function requestApiHostPermission(baseUrl: string): Promise<boolean> {
  if (!baseUrl.trim()) {
    return true;
  }

  try {
    const origin = getApiPermissionOrigin(baseUrl);
    if (!origin) {
      return true;
    }

    const alreadyGranted = await chrome.permissions.contains({ origins: [origin] });
    if (alreadyGranted) {
      return true;
    }
    return await chrome.permissions.request({ origins: [origin] });
  } catch {
    return false;
  }
}

createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <OptionsApp />
  </React.StrictMode>
);
