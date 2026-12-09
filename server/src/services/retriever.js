import { config } from "../config.js";
import { qdrant } from "../clients.js";
import { embedQuery } from "./embeddings.js";
import { mmrSelect } from "./mmr.js";
import { rerank } from "./reranker.js";

const MAX_QUERY_CHARS = 1000;

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function round(value) {
  return typeof value === "number" ? Math.round(value * 10000) / 10000 : value;
}

async function searchVectors(vector, limit) {
  const name = config.qdrant.collection;

  if (typeof qdrant.query === "function") {
    const response = await qdrant.query(name, {
      query: vector,
      limit,
      with_payload: true,
      with_vector: true,
    });
    return response.points;
  }

  return qdrant.search(name, {
    vector,
    limit,
    with_payload: true,
    with_vector: true,
  });
}

function rerankDocument(item) {
  const { title, section, text } = item.payload;
  return `${title} - ${section}\n${text}`;
}

export async function retrieve(rawQuery) {
  const startedAt = Date.now();

  if (typeof rawQuery !== "string" || !rawQuery.trim()) {
    throw httpError(400, "A question is required.");
  }

  const query = rawQuery.replace(/\s+/g, " ").trim();

  if (query.length > MAX_QUERY_CHARS) {
    throw httpError(
      400,
      `The question is too long. The maximum is ${MAX_QUERY_CHARS} characters.`
    );
  }

  const { candidates: candidateLimit, mmrTopK, mmrLambda, rerankTopN } =
    config.retrieval;

  const embedStartedAt = Date.now();
  const queryVector = await embedQuery(query);
  const embedMs = Date.now() - embedStartedAt;

  const searchStartedAt = Date.now();
  const points = await searchVectors(queryVector, candidateLimit);
  const searchMs = Date.now() - searchStartedAt;

  const candidates = points
    .map((point, index) => ({
      id: point.id,
      score: point.score,
      vector: point.vector,
      payload: point.payload || {},
      vectorRank: index + 1,
    }))
    .filter((item) => Array.isArray(item.vector));

  const basePipeline = {
    candidates: candidates.length,
    afterMmr: 0,
    returned: 0,
    mmrLambda,
    embeddingModel: config.gemini.embedModel,
    rerankModel: config.cohere.rerankModel,
    rerankApplied: false,
    rerankError: null,
  };

  if (candidates.length === 0) {
    return {
      query,
      chunks: [],
      pipeline: basePipeline,
      timings: {
        embedMs,
        searchMs,
        mmrMs: 0,
        rerankMs: 0,
        totalMs: Date.now() - startedAt,
      },
    };
  }

  const mmrStartedAt = Date.now();
  const selected = mmrSelect(candidates, {
    k: Math.min(mmrTopK, candidates.length),
    lambda: mmrLambda,
  });
  const mmrMs = Date.now() - mmrStartedAt;

  let ordered = selected
    .slice(0, rerankTopN)
    .map((item) => ({ ...item, rerankScore: null }));
  let rerankApplied = false;
  let rerankError = null;

  const rerankStartedAt = Date.now();
  try {
    const results = await rerank(
      query,
      selected.map(rerankDocument),
      rerankTopN
    );
    ordered = results.map((result) => ({
      ...selected[result.index],
      rerankScore: result.score,
    }));
    rerankApplied = true;
  } catch (error) {
    console.warn(`Rerank skipped: ${error.message}`);
    rerankError = "Reranker unavailable, showing vector search order.";
  }
  const rerankMs = Date.now() - rerankStartedAt;

  const chunks = ordered.map((item, index) => ({
    rank: index + 1,
    id: item.id,
    docId: item.payload.docId,
    title: item.payload.title,
    source: item.payload.source,
    section: item.payload.section,
    sections: item.payload.sections || [item.payload.section],
    position: item.payload.position,
    totalChunks: item.payload.totalChunks,
    tokenEstimate: item.payload.tokenEstimate,
    text: item.payload.text,
    vectorScore: round(item.score),
    vectorRank: item.vectorRank,
    mmrRank: item.mmrRank,
    rerankScore: round(item.rerankScore),
  }));

  return {
    query,
    chunks,
    pipeline: {
      ...basePipeline,
      afterMmr: selected.length,
      returned: chunks.length,
      rerankApplied,
      rerankError,
    },
    timings: {
      embedMs,
      searchMs,
      mmrMs,
      rerankMs,
      totalMs: Date.now() - startedAt,
    },
  };
}