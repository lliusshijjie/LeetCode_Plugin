import type { AiSettings } from "../../types";
import type { RewritePrompt } from "../promptTemplates";

type OpenAiCompatibleRequestInput = {
  settings: AiSettings;
  prompt: RewritePrompt;
  timeoutMs?: number;
};

export type OpenAiCompatibleRequest = {
  url: string;
  headers: {
    "Content-Type": string;
    Authorization: string;
  };
  body: {
    model: string;
    temperature: number;
    messages: Array<{ role: "system" | "user"; content: string }>;
  };
};

const DEFAULT_REQUEST_TIMEOUT_MS = 45_000;

export function buildOpenAiCompatibleRequest(input: OpenAiCompatibleRequestInput): OpenAiCompatibleRequest {
  const baseUrl = input.settings.baseUrl.replace(/\/+$/, "");
  return {
    url: `${baseUrl}/chat/completions`,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.settings.apiKey}`
    },
    body: {
      model: input.settings.model,
      temperature: input.settings.temperature,
      messages: [
        { role: "system", content: input.prompt.system },
        { role: "user", content: input.prompt.user }
      ]
    }
  };
}

export async function callOpenAiCompatible(input: OpenAiCompatibleRequestInput): Promise<string> {
  const request = buildOpenAiCompatibleRequest(input);
  const timeoutMs = Number.isFinite(input.timeoutMs) && (input.timeoutMs as number) > 0 ? (input.timeoutMs as number) : DEFAULT_REQUEST_TIMEOUT_MS;
  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort();
      reject(new Error(`AI provider request timed out after ${timeoutMs}ms.`));
    }, timeoutMs);
  });

  let response: Response;
  try {
    response = (await Promise.race([
      fetch(request.url, {
        method: "POST",
        headers: request.headers,
        body: JSON.stringify(request.body),
        signal: controller.signal
      }),
      timeoutPromise
    ])) as Response;
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }

  if (!response.ok) {
    throw new Error(`AI provider request failed: ${response.status}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("AI provider response did not include message content.");
  }
  return content;
}
