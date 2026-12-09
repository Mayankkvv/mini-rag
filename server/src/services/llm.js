import { config } from "../config.js";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MAX_ATTEMPTS = 3;
const TIMEOUT_MS = 40000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildBody(messages, withReasoningEffort) {
  const body = {
    model: config.groq.model,
    messages,
    temperature: config.llm.temperature,
    max_completion_tokens: config.llm.maxCompletionTokens,
  };
  if (withReasoningEffort && config.llm.reasoningEffort) {
    body.reasoning_effort = config.llm.reasoningEffort;
  }
  return JSON.stringify(body);
}

export async function generate(messages) {
  let withReasoningEffort = true;
  let attempt = 0;

  while (attempt < MAX_ATTEMPTS) {
    attempt += 1;
    let response;

    try {
      response = await fetch(GROQ_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.groq.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: buildBody(messages, withReasoningEffort),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      if (attempt === MAX_ATTEMPTS) {
        throw new Error(`Groq request failed: ${error.message}`);
      }
      await sleep(1000 * attempt);
      continue;
    }

    if (response.ok) {
      const data = await response.json();
      const choice = data.choices && data.choices[0];
      const text =
        choice && choice.message && choice.message.content
          ? choice.message.content.trim()
          : "";

      if (!text) {
        throw new Error(
          choice && choice.finish_reason === "length"
            ? "The model ran out of tokens before writing an answer. Raise LLM_MAX_TOKENS."
            : "The model returned an empty answer."
        );
      }

      const usage = data.usage || {};
      return {
        text,
        model: data.model || config.groq.model,
        finishReason: choice.finish_reason,
        usage: {
          promptTokens: usage.prompt_tokens || 0,
          completionTokens: usage.completion_tokens || 0,
          totalTokens: usage.total_tokens || 0,
        },
      };
    }

    const detail = await response.text();

    if (response.status === 400 && withReasoningEffort && /reasoning/i.test(detail)) {
      withReasoningEffort = false;
      attempt -= 1;
      continue;
    }

    const retryable = response.status === 429 || response.status >= 500;

    if (!retryable || attempt === MAX_ATTEMPTS) {
      const error = new Error(
        `Groq request failed with status ${response.status}: ${detail.slice(0, 300)}`
      );
      error.status = response.status;
      throw error;
    }

    const retryAfter = Number(response.headers.get("retry-after"));
    const waitMs =
      Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 10000)
        : 1000 * 2 ** attempt;
    await sleep(waitMs);
  }

  throw new Error("Groq request failed after all attempts");
}