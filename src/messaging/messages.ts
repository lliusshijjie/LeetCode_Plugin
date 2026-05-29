import type { AssistantMessage, AssistantMessageType } from "../types";

export const knownMessageTypes: AssistantMessageType[] = [
  "DETECT_EDITOR",
  "GET_CODE",
  "ANALYZE_CODE",
  "REWRITE_CODE",
  "APPLY_CODE",
  "RESTORE_CODE",
  "AI_REWRITE_CODE",
  "GET_AI_SETTINGS",
  "SAVE_AI_SETTINGS"
];

export type MessageValidationResult =
  | { ok: true; message: AssistantMessage }
  | { ok: false; error: string };

export function validateAssistantMessage(value: unknown): MessageValidationResult {
  if (!isPlainObject(value)) {
    return { ok: false, error: "Message must be an object." };
  }

  if (typeof value.type !== "string" || !knownMessageTypes.includes(value.type as AssistantMessageType)) {
    return { ok: false, error: "Unknown message type." };
  }

  if (!isPlainObject(value.payload)) {
    return { ok: false, error: "Message payload must be an object." };
  }

  return { ok: true, message: value as AssistantMessage };
}

export function createMessage<TPayload extends Record<string, unknown>>(
  type: AssistantMessageType,
  payload: TPayload
): AssistantMessage<TPayload> {
  return { type, payload };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
