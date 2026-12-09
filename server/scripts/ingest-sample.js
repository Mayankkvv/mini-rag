import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ingestDocument, getIndexStats } from "../src/services/ingest.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const filePath = path.join(here, "..", "data", "sample-handbook.md");

async function main() {
  const text = await readFile(filePath, "utf8");
  console.log(`Read ${text.length} characters from sample-handbook.md\n`);

  const result = await ingestDocument({
    text,
    title: "Northwind Labs Employee Handbook",
    source: "sample-handbook.md",
  });

  console.log(`Document id: ${result.docId}`);
  console.log(
    `Chunks: ${result.chunkCount} (about ${result.totalTokenEstimate} tokens in total)`
  );
  console.log(`Embedding model: ${result.embeddingModel} (${result.dimensions} dims)\n`);

  for (const chunk of result.chunks) {
    console.log(
      `Chunk ${chunk.position}/${result.chunkCount} | ~${chunk.tokenEstimate} tokens | section: ${chunk.section}`
    );
    console.log(`  ${chunk.preview}`);
  }

  console.log(
    `\nTimings: embed ${result.timings.embedMs}ms, upsert ${result.timings.upsertMs}ms, total ${result.timings.totalMs}ms`
  );

  const stats = await getIndexStats();
  console.log(
    `\nCollection "${stats.collection}" now holds ${stats.points} points.`
  );
}

main().catch((error) => {
  console.error(`\nFailed: ${error.message}`);
  process.exit(1);
});