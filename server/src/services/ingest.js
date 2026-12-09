import { createHash } from "node:crypto";
import { config } from "../config.js";
import { qdrant } from "../clients.js";
import { chunkText, normalizeText } from "./chunker.js";
import { embedDocuments } from "./embeddings.js";

const UPSERT_BATCH_SIZE = 64;
const DEFAULT_SECTION = "Main text";

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function pointId(docId, index) {
  const hex = sha256(`${docId}:${index}`).slice(0, 32).split("");
  hex[12] = "5";
  hex[16] = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const joined = hex.join("");
  return [
    joined.slice(0, 8),
    joined.slice(8, 12),
    joined.slice(12, 16),
    joined.slice(16, 20),
    joined.slice(20, 32),
  ].join("-");
}

function cleanLabel(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.replace(/\s+/g, " ").trim().slice(0, 120);
}

function deriveTitle(text) {
  const heading = text.match(/^\s{0,3}#{1,6}\s+(.+)$/m);
  const firstLine = text.split("\n").find((line) => line.trim());
  const base = heading ? heading[1] : firstLine || "Untitled document";
  return base.trim().slice(0, 80);
}

async function assertCapacity(docId, incoming) {
  const [stats, existing] = await Promise.all([
    getIndexStats(),
    qdrant.count(config.qdrant.collection, {
      exact: true,
      filter: { must: [{ key: "docId", match: { value: docId } }] },
    }),
  ]);

  const projected = stats.points - existing.count + incoming;

  if (projected > config.limits.maxIndexChunks) {
    throw httpError(
      409,
      `The demo index is full (limit ${config.limits.maxIndexChunks} chunks). Please try again later.`
    );
  }
}

export async function ingestDocument({ text, title, source }) {
  const startedAt = Date.now();

  if (typeof text !== "string" || !text.trim()) {
    throw httpError(400, "Text is required.");
  }

  const normalized = normalizeText(text);

  if (normalized.length > config.limits.maxDocChars) {
    throw httpError(
      400,
      `Text is too long. The maximum is ${config.limits.maxDocChars} characters.`
    );
  }

  const docTitle = cleanLabel(title) || deriveTitle(normalized);
  const docSource = cleanLabel(source) || "pasted-text";
  const docId = sha256(normalized).slice(0, 16);

  const chunks = chunkText(normalized);
  if (chunks.length === 0) {
    throw httpError(400, "There is no content to index.");
  }

  await assertCapacity(docId, chunks.length);

  const embedStartedAt = Date.now();
  const vectors = await embedDocuments(chunks.map((chunk) => chunk.text));
  const embedMs = Date.now() - embedStartedAt;

  const upsertStartedAt = Date.now();

  await qdrant.delete(config.qdrant.collection, {
    wait: true,
    filter: { must: [{ key: "docId", match: { value: docId } }] },
  });

  const ingestedAt = new Date().toISOString();

  const points = chunks.map((chunk, index) => ({
    id: pointId(docId, index),
    vector: vectors[index],
    payload: {
      docId,
      source: docSource,
      title: docTitle,
      section: chunk.section || DEFAULT_SECTION,
      sections: chunk.sections,
      position: chunk.position,
      totalChunks: chunk.totalChunks,
      tokenEstimate: chunk.tokenEstimate,
      text: chunk.text,
      ingestedAt,
    },
  }));

  for (let start = 0; start < points.length; start += UPSERT_BATCH_SIZE) {
    await qdrant.upsert(config.qdrant.collection, {
      wait: true,
      points: points.slice(start, start + UPSERT_BATCH_SIZE),
    });
  }

  const upsertMs = Date.now() - upsertStartedAt;

  return {
    docId,
    title: docTitle,
    source: docSource,
    chunkCount: chunks.length,
    totalTokenEstimate: chunks.reduce(
      (sum, chunk) => sum + chunk.tokenEstimate,
      0
    ),
    embeddingModel: config.gemini.embedModel,
    dimensions: config.gemini.embedDimensions,
    chunks: chunks.map((chunk) => ({
      position: chunk.position,
      section: chunk.section || DEFAULT_SECTION,
      sections: chunk.sections,
      tokenEstimate: chunk.tokenEstimate,
      preview: chunk.text.replace(/\s+/g, " ").slice(0, 90),
    })),
    timings: {
      embedMs,
      upsertMs,
      totalMs: Date.now() - startedAt,
    },
  };
}

export async function getIndexStats() {
  const info = await qdrant.getCollection(config.qdrant.collection);
  const vectors = info.config.params.vectors;
  return {
    collection: config.qdrant.collection,
    points: info.points_count ?? 0,
    dimensions: vectors.size,
    distance: vectors.distance,
  };
}