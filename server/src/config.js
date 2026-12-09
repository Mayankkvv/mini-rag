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

const chunkSizeTokens = Number(process.env.CHUNK_SIZE_TOKENS) || 1000;
const chunkOverlapTokens = Number(process.env.CHUNK_OVERLAP_TOKENS) || 120;

if (chunkOverlapTokens >= chunkSizeTokens) {
  console.error("CHUNK_OVERLAP_TOKENS must be smaller than CHUNK_SIZE_TOKENS.");
  process.exit(1);
}

export const config = {
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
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
  },
};