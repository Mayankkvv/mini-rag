import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "../src/config.js";
import { qdrant } from "../src/clients.js";
import { normalizeText } from "../src/services/chunker.js";
import { getIndexStats } from "../src/services/ingest.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(here, "..", "data");
const apply = process.argv.includes("--apply");
const UNKNOWN_ID = "(no docId)";

function docIdOf(text) {
  return createHash("sha256")
    .update(normalizeText(text))
    .digest("hex")
    .slice(0, 16);
}

async function loadSampleIds() {
  const files = (await readdir(dataDir))
    .filter((name) => name.endsWith(".md"))
    .sort();

  const ids = new Map();
  for (const file of files) {
    const text = await readFile(path.join(dataDir, file), "utf8");
    ids.set(docIdOf(text), file);
  }
  return ids;
}

async function listDocuments() {
  const documents = new Map();
  let offset;

  do {
    const page = await qdrant.scroll(config.qdrant.collection, {
      limit: 256,
      offset,
      with_payload: ["docId", "title", "source"],
      with_vector: false,
    });

    for (const point of page.points) {
      const payload = point.payload || {};
      const key = payload.docId || UNKNOWN_ID;
      const entry = documents.get(key) || {
        docId: key,
        title: payload.title || "Untitled",
        source: payload.source || "unknown",
        chunks: 0,
      };
      entry.chunks += 1;
      documents.set(key, entry);
    }

    offset = page.next_page_offset ?? undefined;
  } while (offset !== undefined);

  return [...documents.values()];
}

async function main() {
  const sampleIds = await loadSampleIds();
  const documents = await listDocuments();

  console.log(`Collection: ${config.qdrant.collection}`);
  console.log(`Mode: ${apply ? "APPLY (will delete)" : "dry run (nothing is deleted)"}\n`);
  console.log(`${documents.length} document(s) in the index:\n`);

  for (const doc of documents) {
    const tag = sampleIds.has(doc.docId) ? "sample" : "extra ";
    console.log(
      `  [${tag}] ${doc.title} | ${doc.source} | ${doc.chunks} chunk(s) | id ${doc.docId}`
    );
  }

  const missing = [...sampleIds]
    .filter(([id]) => !documents.some((doc) => doc.docId === id))
    .map(([, file]) => file);

  if (missing.length > 0) {
    console.log(
      `\nSample file(s) not found in the index: ${missing.join(", ")}. Run npm run ingest:sample to add them back.`
    );
  }

  const extras = documents.filter((doc) => !sampleIds.has(doc.docId));
  const deletable = extras.filter((doc) => doc.docId !== UNKNOWN_ID);
  const skipped = extras.length - deletable.length;
  const extraChunks = deletable.reduce((sum, doc) => sum + doc.chunks, 0);

  if (skipped > 0) {
    console.log(
      `\n${skipped} entry(ies) without a document id were left alone.`
    );
  }

  if (deletable.length === 0) {
    console.log("\nNothing to clean up.");
    return;
  }

  if (!apply) {
    console.log(
      `\nDry run: ${deletable.length} extra document(s) with ${extraChunks} chunk(s) would be deleted.`
    );
    console.log("Run npm run cleanup:apply to delete them.");
    return;
  }

  for (const doc of deletable) {
    await qdrant.delete(config.qdrant.collection, {
      wait: true,
      filter: { must: [{ key: "docId", match: { value: doc.docId } }] },
    });
    console.log(`Deleted: ${doc.title} (${doc.chunks} chunk(s))`);
  }

  const stats = await getIndexStats();
  console.log(`\nDone. The collection now holds ${stats.points} points.`);
}

main().catch((error) => {
  console.error(`\nFailed: ${error.message}`);
  process.exit(1);
});