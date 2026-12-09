import { config } from "../config.js";
import { gemini } from "../clients.js";

const BATCH_SIZE = 20;
const MAX_ATTEMPTS = 5;
const RETRYABLE_STATUSES = [429, 500, 502, 503, 504];
const RETRYABLE_PATTERN =
  /RESOURCE_EXHAUSTED|UNAVAILABLE|quota|rate limit|overloaded|fetch failed|timeout|ECONNRESET/i;

let useTaskType = true;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTaskTypeRejection(message) {
  return (
    /task/i.test(message) && /(invalid|not supported|unsupported|unexpected)/i.test(message)
  );
}

async function embedBatch(texts, taskType) {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const requestConfig = {
        outputDimensionality: config.gemini.embedDimensions,
      };
      if (useTaskType) {
        requestConfig.taskType = taskType;
      }

      const response = await gemini.models.embedContent({
        model: config.gemini.embedModel,
        contents: texts.map((text) => ({ parts: [{ text }] })),
        config: requestConfig,
      });

      const vectors = (response.embeddings || []).map((item) => item.values);

      if (vectors.length !== texts.length) {
        throw new Error(
          `Expected ${texts.length} embeddings but received ${vectors.length}`
        );
      }
      for (const vector of vectors) {
        if (!vector || vector.length !== config.gemini.embedDimensions) {
          throw new Error(
            `Expected ${config.gemini.embedDimensions} dimensions but received ${vector ? vector.length : 0}`
          );
        }
      }
      return vectors;
    } catch (error) {
      const message = String(error.message || error);

      if (useTaskType && isTaskTypeRejection(message)) {
        useTaskType = false;
        continue;
      }

      const retryable =
        RETRYABLE_STATUSES.includes(error.status) ||
        RETRYABLE_PATTERN.test(message);

      if (!retryable || attempt === MAX_ATTEMPTS) {
        throw new Error(`Embedding request failed: ${message}`);
      }

      const waitMs = 1000 * 2 ** attempt;
      console.warn(`Embedding attempt ${attempt} failed, retrying in ${waitMs}ms`);
      await sleep(waitMs);
    }
  }

  throw new Error("Embedding request failed after all attempts");
}

async function embedAll(texts, taskType) {
  const vectors = [];
  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    const batch = texts.slice(start, start + BATCH_SIZE);
    const result = await embedBatch(batch, taskType);
    vectors.push(...result);
  }
  return vectors;
}

export function embedDocuments(texts) {
  return embedAll(texts, "RETRIEVAL_DOCUMENT");
}

export async function embedQuery(text) {
  const [vector] = await embedAll([text], "RETRIEVAL_QUERY");
  return vector;
}