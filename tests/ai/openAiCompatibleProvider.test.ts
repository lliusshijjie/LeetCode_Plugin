import { afterEach, describe, expect, it, vi } from "vitest";
import { buildOpenAiCompatibleRequest, callOpenAiCompatible } from "../../src/ai/providers/openAiCompatibleProvider";

describe("buildOpenAiCompatibleRequest", () => {
  it("builds chat completions request without leaking key into body", () => {
    const request = buildOpenAiCompatibleRequest({
      settings: {
        enabled: true,
        providerType: "openai-compatible",
        baseUrl: "https://api.example.com/v1/",
        apiKey: "secret-key",
        model: "model-a",
        temperature: 0.2
      },
      prompt: {
        system: "system prompt",
        user: "user prompt"
      }
    });

    expect(request.url).toBe("https://api.example.com/v1/chat/completions");
    expect(request.headers.Authorization).toBe("Bearer secret-key");
    expect(JSON.stringify(request.body)).not.toContain("secret-key");
    expect(request.body.messages).toHaveLength(2);
  });
});

describe("callOpenAiCompatible", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("fails fast when provider request hangs", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>(() => {
            // pending forever
          })
      )
    );

    const promise = callOpenAiCompatible({
      settings: {
        enabled: true,
        providerType: "openai-compatible",
        baseUrl: "https://api.example.com/v1",
        apiKey: "secret-key",
        model: "model-a",
        temperature: 0.2
      },
      prompt: {
        system: "system prompt",
        user: "user prompt"
      },
      timeoutMs: 10
    });

    const rejection = expect(promise).rejects.toThrow("timed out");
    await vi.advanceTimersByTimeAsync(20);
    await rejection;
  });
});
