import { describe, expect, it } from "vitest";
import { validateAssistantMessage } from "../../src/messaging/messages";

describe("message validation", () => {
  it("accepts known messages with object payloads", () => {
    const result = validateAssistantMessage({ type: "GET_CODE", payload: {} });

    expect(result.ok).toBe(true);
  });

  it("rejects unknown messages and invalid payloads", () => {
    expect(validateAssistantMessage({ type: "UNKNOWN", payload: {} }).ok).toBe(false);
    expect(validateAssistantMessage({ type: "GET_CODE", payload: null }).ok).toBe(false);
    expect(validateAssistantMessage("GET_CODE").ok).toBe(false);
  });
});
