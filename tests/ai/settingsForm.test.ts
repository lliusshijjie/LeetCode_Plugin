import { describe, expect, it } from "vitest";
import { getApiPermissionOrigin, prepareAiSettingsSavePayload } from "../../src/ai/settingsForm";
import type { AiSettings } from "../../src/types";

const baseSettings: AiSettings = {
  enabled: true,
  providerType: "openai-compatible",
  baseUrl: "https://api.example.com/v1",
  apiKey: "",
  model: "model-a",
  temperature: 0.2
};

describe("settings form helpers", () => {
  it("keeps existing key when key input is empty", () => {
    expect(prepareAiSettingsSavePayload(baseSettings, true).apiKey).toBe("__KEEP_EXISTING__");
  });

  it("keeps empty key for first-time save", () => {
    expect(prepareAiSettingsSavePayload(baseSettings, false).apiKey).toBe("");
  });

  it("keeps user-entered API key", () => {
    expect(prepareAiSettingsSavePayload({ ...baseSettings, apiKey: "new-key" }, true).apiKey).toBe("new-key");
  });

  it("derives optional permission origin from the configured base URL", () => {
    expect(getApiPermissionOrigin("https://api.example.com/v1/")).toBe("https://api.example.com/*");
    expect(getApiPermissionOrigin("")).toBeUndefined();
    expect(getApiPermissionOrigin("not a url")).toBeUndefined();
  });
});
