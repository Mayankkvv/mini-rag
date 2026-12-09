import { config } from "../src/config.js";
import { qdrant, gemini } from "../src/clients.js";

async function runStep(label, task) {
  process.stdout.write(`${label} ... `);
  try {
    const result = await task();
    console.log(`OK${result ? ` (${result})` : ""}`);
  } catch (error) {
    console.log("FAILED");
    throw new Error(`${label}: ${error.message}`);
  }
}

async function checkQdrant() {
  const { collections } = await qdrant.getCollections();
  return `${collections.length} existing collections`;
}

async function checkGemini() {
  const response = await gemini.models.embedContent({
    model: config.gemini.embedModel,
    contents: "Connection test for the Mini RAG project",
    config: { outputDimensionality: config.gemini.embedDimensions },
  });
  const values = response.embeddings?.[0]?.values;
  if (!values || values.length === 0) {
    throw new Error("No embedding was returned");
  }
  if (values.length !== config.gemini.embedDimensions) {
    throw new Error(
      `Expected ${config.gemini.embedDimensions} dimensions but received ${values.length}`
    );
  }
  return `${values.length} dimensions`;
}

async function checkGroq() {
  const response = await fetch("https://api.groq.com/openai/v1/models", {
    headers: { Authorization: `Bearer ${config.groq.apiKey}` },
  });
  if (!response.ok) {
    throw new Error(`Groq responded with status ${response.status}`);
  }
  const body = await response.json();
  const ids = body.data.map((model) => model.id);
  if (!ids.includes(config.groq.model)) {
    throw new Error(
      `Model ${config.groq.model} was not found. Available: ${ids.join(", ")}`
    );
  }
  return config.groq.model;
}

async function ensureCollection() {
  const name = config.qdrant.collection;
  const { collections } = await qdrant.getCollections();
  const exists = collections.some((collection) => collection.name === name);
  if (exists) {
    return "already exists";
  }
  await qdrant.createCollection(name, {
    vectors: {
      size: config.gemini.embedDimensions,
      distance: "Cosine",
    },
  });
  return "created";
}

async function ensurePayloadIndexes() {
  for (const field of ["docId", "source"]) {
    await qdrant.createPayloadIndex(config.qdrant.collection, {
      field_name: field,
      field_schema: "keyword",
      wait: true,
    });
  }
  return "docId, source";
}

async function verifyCollection() {
  const info = await qdrant.getCollection(config.qdrant.collection);
  const vectors = info.config.params.vectors;
  if (vectors.size !== config.gemini.embedDimensions) {
    throw new Error(
      `Collection has ${vectors.size} dimensions but .env says ${config.gemini.embedDimensions}. Delete the collection in the Qdrant dashboard and run again.`
    );
  }
  return `${vectors.size} dims, ${vectors.distance}, ${info.points_count ?? 0} points`;
}

async function main() {
  console.log(`Collection: ${config.qdrant.collection}\n`);
  await runStep("Connect to Qdrant", checkQdrant);
  await runStep("Embed with Gemini", checkGemini);
  await runStep("Check Groq key and model", checkGroq);
  await runStep("Collection", ensureCollection);
  await runStep("Payload indexes", ensurePayloadIndexes);
  await runStep("Verify collection", verifyCollection);
  console.log("\nAll set. Your vector database is ready.");
}

main().catch((error) => {
  console.error(`\n${error.message}`);
  process.exit(1);
});