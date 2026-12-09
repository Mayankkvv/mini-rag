import { config } from "../config.js";
import { estimateTokens } from "./chunker.js";

const PER_MILLION = 1000000;

export function estimateAskCost({ query, usage, pipeline }) {
  const { pricing } = config;

  const embedding =
    (estimateTokens(query) / PER_MILLION) * pricing.embedPerMillion;

  const rerank =
    pipeline && pipeline.rerankApplied ? pricing.rerankPerThousand / 1000 : 0;

  const llm = usage
    ? (usage.promptTokens / PER_MILLION) * pricing.llmInputPerMillion +
      (usage.completionTokens / PER_MILLION) * pricing.llmOutputPerMillion
    : 0;

  return {
    currency: "USD",
    embedding,
    rerank,
    llm,
    total: embedding + rerank + llm,
  };
}