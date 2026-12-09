import { config } from "../config.js";
import { retrieve } from "./retriever.js";
import { generate } from "./llm.js";
import { buildMessages, NO_ANSWER_TOKEN, RETRY_REMINDER } from "./prompt.js";

const NO_ANSWER_MESSAGE =
  "I couldn't find an answer to that in the provided documents.";
const EMPTY_INDEX_MESSAGE =
  "No documents have been indexed yet. Add some text first, then ask again.";
const CITATION_PATTERN =
  /[\[【]\s*(?:sources?\s*)?(\d+(?:\s*(?:,|;|and|&)\s*(?:sources?\s*)?\d+)*)\s*(?:†[^\]】]*)?[\]】]/gi;
const NO_ANSWER_PATTERN = new RegExp(`^\\s*${NO_ANSWER_TOKEN}\\b`, "i");

function normalizeCitations(text, maxNumber) {
  const cited = new Set();

  const cleaned = text
    .replace(CITATION_PATTERN, (match, group) => {
      const numbers = [
        ...new Set((group.match(/\d+/g) || []).map((value) => Number(value))),
      ].filter((number) => number >= 1 && number <= maxNumber);
      numbers.forEach((number) => cited.add(number));
      return numbers.map((number) => `[${number}]`).join("");
    })
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .trim();

  return { text: cleaned, cited };
}

function interpret(rawText, sourceCount) {
  if (NO_ANSWER_PATTERN.test(rawText)) {
    return { kind: "declined" };
  }
  const { text, cited } = normalizeCitations(rawText, sourceCount);
  if (cited.size === 0) {
    return { kind: "uncited" };
  }
  return { kind: "answered", text, cited };
}

function buildSources(chunks) {
  return chunks.map((chunk, index) => ({
    number: index + 1,
    chunkId: chunk.id,
    docId: chunk.docId,
    title: chunk.title,
    source: chunk.source,
    section: chunk.section,
    sections: chunk.sections,
    position: chunk.position,
    totalChunks: chunk.totalChunks,
    text: chunk.text,
    rerankScore: chunk.rerankScore,
    vectorScore: chunk.vectorScore,
    cited: false,
  }));
}

function addUsage(total, usage) {
  return {
    promptTokens: total.promptTokens + usage.promptTokens,
    completionTokens: total.completionTokens + usage.completionTokens,
    totalTokens: total.totalTokens + usage.totalTokens,
  };
}

function buildResult({
  retrieval,
  sources,
  status,
  reason,
  answer,
  usage,
  model,
  llmMs,
  retried,
  startedAt,
}) {
  return {
    query: retrieval.query,
    status,
    reason,
    answer,
    sources,
    pipeline: { ...retrieval.pipeline, llmRetried: retried },
    usage,
    model,
    timings: {
      ...retrieval.timings,
      retrievalMs: retrieval.timings.totalMs,
      llmMs,
      totalMs: Date.now() - startedAt,
    },
  };
}

function wrapLlmError(error) {
  console.error(`LLM error: ${error.message}`);
  const busy = error.status === 429;
  const wrapped = new Error(
    busy
      ? "The language model is busy right now. Please try again in a moment."
      : "The language model is unavailable right now. Please try again in a moment."
  );
  wrapped.status = busy ? 429 : 503;
  wrapped.expose = true;
  return wrapped;
}

async function askModel(messages) {
  try {
    return await generate(messages);
  } catch (error) {
    throw wrapLlmError(error);
  }
}

export async function answerQuestion(rawQuery) {
  const startedAt = Date.now();
  const retrieval = await retrieve(rawQuery);
  const sources = buildSources(retrieval.chunks);
  const base = {
    retrieval,
    sources,
    startedAt,
    usage: null,
    model: null,
    llmMs: 0,
    retried: false,
  };

  if (sources.length === 0) {
    return buildResult({
      ...base,
      status: "no_answer",
      reason: "empty_index",
      answer: EMPTY_INDEX_MESSAGE,
    });
  }

  const topScore = sources[0].rerankScore;
  if (
    retrieval.pipeline.rerankApplied &&
    topScore !== null &&
    topScore < config.answering.minRerankScore
  ) {
    return buildResult({
      ...base,
      status: "no_answer",
      reason: "low_relevance",
      answer: NO_ANSWER_MESSAGE,
    });
  }

  const messages = buildMessages(retrieval.query, retrieval.chunks);
  const llmStartedAt = Date.now();

  let generated = await askModel(messages);
  let usage = { ...generated.usage };
  let retried = false;
  let outcome = interpret(generated.text, sources.length);

  if (outcome.kind === "uncited") {
    retried = true;
    console.warn(
      `Answer had no valid citations, retrying once. Raw answer: ${JSON.stringify(generated.text.slice(0, 400))}`
    );
    generated = await askModel([
      ...messages,
      { role: "assistant", content: generated.text },
      { role: "user", content: RETRY_REMINDER },
    ]);
    usage = addUsage(usage, generated.usage);
    outcome = interpret(generated.text, sources.length);

    if (outcome.kind === "uncited") {
      console.warn(
        `Retry also had no valid citations. Raw answer: ${JSON.stringify(generated.text.slice(0, 400))}`
      );
    }
  }

  const llmInfo = {
    usage,
    model: generated.model,
    llmMs: Date.now() - llmStartedAt,
    retried,
  };

  if (outcome.kind === "declined") {
    return buildResult({
      ...base,
      ...llmInfo,
      status: "no_answer",
      reason: "model_declined",
      answer: NO_ANSWER_MESSAGE,
    });
  }

  if (outcome.kind === "uncited") {
    return buildResult({
      ...base,
      ...llmInfo,
      status: "no_answer",
      reason: "uncited",
      answer: NO_ANSWER_MESSAGE,
    });
  }

  sources.forEach((source) => {
    source.cited = outcome.cited.has(source.number);
  });

  return buildResult({
    ...base,
    ...llmInfo,
    status: "answered",
    reason: null,
    answer: outcome.text,
  });
}