import { config } from "../config.js";

const RERANK_URL = "https://api.cohere.com/v2/rerank";
const MAX_ATTEMPTS = 3;
const TIMEOUT_MS = 20000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function rerank(query, documents, topN) {
  const body = JSON.stringify({
    model: config.cohere.rerankModel,
    query,
    documents,
    top_n: Math.min(topN, documents.length),
  });

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let response;

    try {
      response = await fetch(RERANK_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.cohere.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      if (attempt === MAX_ATTEMPTS) {
        throw new Error(`Cohere rerank request failed: ${error.message}`);
      }
      await sleep(1000 * attempt);
      continue;
    }

    if (response.ok) {
      const data = await response.json();
      if (!Array.isArray(data.results)) {
        throw new Error("Cohere rerank returned an unexpected response");
      }
      return data.results.map((item) => ({
        index: item.index,
        score: item.relevance_score,
      }));
    }

    const detail = await response.text();
    const retryable = response.status === 429 || response.status >= 500;

    if (!retryable || attempt === MAX_ATTEMPTS) {
      const error = new Error(
        `Cohere rerank failed with status ${response.status}: ${detail.slice(0, 300)}`
      );
      error.status = response.status;
      throw error;
    }

    await sleep(1000 * 2 ** attempt);
  }

  throw new Error("Cohere rerank failed after all attempts");
}