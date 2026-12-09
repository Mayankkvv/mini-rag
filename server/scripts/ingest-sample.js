import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ingestDocument, getIndexStats } from "../src/services/ingest.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(here, "..", "data");

async function main() {
  const files = (await readdir(dataDir))
    .filter((name) => name.endsWith(".md"))
    .sort();

  if (files.length === 0) {
    throw new Error("No .md files were found in server/data");
  }

  for (const file of files) {
    const text = await readFile(path.join(dataDir, file), "utf8");
    console.log(`Reading ${file} (${text.length} characters)`);

    const result = await ingestDocument({ text, source: file });

    console.log(`  Title: ${result.title}`);
    console.log(`  Document id: ${result.docId}`);
    console.log(
      `  Chunks: ${result.chunkCount} (about ${result.totalTokenEstimate} tokens)`
    );
    for (const chunk of result.chunks) {
      console.log(
        `  - Chunk ${chunk.position}/${result.chunkCount} | ~${chunk.tokenEstimate} tokens | section: ${chunk.section}`
      );
    }
    console.log(
      `  Timings: embed ${result.timings.embedMs}ms, upsert ${result.timings.upsertMs}ms, total ${result.timings.totalMs}ms\n`
    );
  }

  const stats = await getIndexStats();
  console.log(
    `Collection "${stats.collection}" now holds ${stats.points} points.`
  );
}

main().catch((error) => {
  console.error(`\nFailed: ${error.message}`);
  process.exit(1);
});