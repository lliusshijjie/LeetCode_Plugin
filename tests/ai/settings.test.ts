import { describe, expect, it } from "vitest";
import { sanitizeAiSettings } from "../../src/ai/settings";

describe("sanitizeAiSettings", () => {
  it("returns saved settings with a hasApiKey flag", () => {
    const settings = sanitizeAiSettings({
      enabled: true,
      providerType: "openai-compatible",
      baseUrl: "https://api.example.com/v1",
      apiKey: "secret-key",
      model: "model-a",
      temperature: 0.2
    });

    expect(settings.hasApiKey).toBe(true);
    expect(settings.apiKey).toBe("secret-key");
  });
});
