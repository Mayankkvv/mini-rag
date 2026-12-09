import "dotenv/config";

const required = [
  "QDRANT_URL",
  "QDRANT_API_KEY",
  "GEMINI_API_KEY",
  "COHERE_API_KEY",
  "GROQ_API_KEY",
];

const missing = required.filter(
  (key) => !process.env[key] || !process.env[key].trim()
);

if (missing.length > 0) {
  console.error(`Missing environment variables: ${missing.join(", ")}`);
  console.error("Open server/.env and fill them in.");
  process.exit(1);
}

function numberFromEnv(name, fallback, min, max) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    console.error(`${name} must be a number between ${min} and ${max}.`);
    process.exit(1);
  }
  return value;
}

const chunkSizeTokens = Number(process.env.CHUNK_SIZE_TOKENS) || 1000;
const chunkOverlapTokens = Number(process.env.CHUNK_OVERLAP_TOKENS) || 120;

if (chunkOverlapTokens >= chunkSizeTokens) {
  console.error("CHUNK_OVERLAP_TOKENS must be smaller than CHUNK_SIZE_TOKENS.");
  process.exit(1);
}

const candidates = numberFromEnv("RETRIEVE_CANDIDATES", 20, 1, 100);
const mmrTopK = Math.min(numberFromEnv("MMR_TOP_K", 6, 1, 50), candidates);
const mmrLambda = numberFromEnv("MMR_LAMBDA", 0.7, 0, 1);
const rerankTopN = Math.min(numberFromEnv("RERANK_TOP_N", 3, 1, 20), mmrTopK);

const reasoningEffort = (process.env.LLM_REASONING_EFFORT || "low")
  .trim()
  .toLowerCase();

if (!["low", "medium", "high", "off"].includes(reasoningEffort)) {
  console.error("LLM_REASONING_EFFORT must be low, medium, high or off.");
  process.exit(1);
}

const clientOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

export const config = {
  port: Number(process.env.PORT) || 5000,
  trustProxy: numberFromEnv("TRUST_PROXY_HOPS", 1, 0, 5),
  clientOrigins,
  qdrant: {
    url: process.env.QDRANT_URL.trim(),
    apiKey: process.env.QDRANT_API_KEY.trim(),
    collection: (process.env.QDRANT_COLLECTION || "mini_rag_chunks").trim(),
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY.trim(),
    embedModel: (process.env.GEMINI_EMBED_MODEL || "gemini-embedding-2").trim(),
    embedDimensions: Number(process.env.EMBED_DIMENSIONS) || 768,
  },
  cohere: {
    apiKey: process.env.COHERE_API_KEY.trim(),
    rerankModel: (process.env.COHERE_RERANK_MODEL || "rerank-v3.5").trim(),
  },
  groq: {
    apiKey: process.env.GROQ_API_KEY.trim(),
    model: (process.env.GROQ_MODEL || "openai/gpt-oss-120b").trim(),
  },
  chunking: {
    sizeTokens: chunkSizeTokens,
    overlapTokens: chunkOverlapTokens,
    charsPerToken: 4,
  },
  limits: {
    maxDocChars: Number(process.env.MAX_DOC_CHARS) || 200000,
    maxIndexChunks: numberFromEnv("MAX_INDEX_CHUNKS", 500, 10, 100000),
  },
  retrieval: {
    candidates,
    mmrTopK,
    mmrLambda,
    rerankTopN,
  },
  llm: {
    temperature: numberFromEnv("LLM_TEMPERATURE", 0.1, 0, 1),
    maxCompletionTokens: numberFromEnv("LLM_MAX_TOKENS", 1500, 200, 8000),
    reasoningEffort: reasoningEffort === "off" ? null : reasoningEffort,
  },
  answering: {
    minRerankScore: numberFromEnv("NO_ANSWER_MIN_SCORE", 0.2, 0, 1),
  },
  rateLimit: {
    windowMs: 60000,
    askPerWindow: numberFromEnv("RATE_LIMIT_ASK_PER_MIN", 8, 1, 1000),
    ingestPerWindow: numberFromEnv("RATE_LIMIT_INGEST_PER_MIN", 5, 1, 1000),
  },
  pricing: {
    llmInputPerMillion: numberFromEnv("PRICE_LLM_INPUT_PER_M", 0.33, 0, 1000),
    llmOutputPerMillion: numberFromEnv("PRICE_LLM_OUTPUT_PER_M", 0.71, 0, 1000),
    embedPerMillion: numberFromEnv("PRICE_EMBED_PER_M", 0.2, 0, 1000),
    rerankPerThousand: numberFromEnv("PRICE_RERANK_PER_1K", 2, 0, 1000),
  },
};