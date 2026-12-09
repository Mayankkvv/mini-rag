import { retrieve } from "../src/services/retriever.js";

const query = process.argv.slice(2).join(" ").trim();

if (!query) {
  console.error('Usage: node scripts/test-search.js "your question"');
  process.exit(1);
}

async function main() {
  const result = await retrieve(query);
  const { pipeline, timings } = result;

  console.log(`Question: ${result.query}\n`);
  console.log(`Vector search found ${pipeline.candidates} chunks`);
  console.log(`MMR kept ${pipeline.afterMmr} (lambda ${pipeline.mmrLambda})`);
  console.log(
    `Reranker: ${pipeline.rerankApplied ? pipeline.rerankModel : "not applied"}`
  );
  if (pipeline.rerankError) {
    console.log(`Note: ${pipeline.rerankError}`);
  }
  console.log("");

  for (const chunk of result.chunks) {
    const rerankScore =
      chunk.rerankScore === null ? "n/a" : chunk.rerankScore.toFixed(4);
    console.log(
      `#${chunk.rank} ${chunk.title} > ${chunk.section} (chunk ${chunk.position}/${chunk.totalChunks})`
    );
    console.log(
      `   rerank score ${rerankScore} | vector score ${chunk.vectorScore.toFixed(4)} | vector rank ${chunk.vectorRank} | mmr rank ${chunk.mmrRank}`
    );
    console.log(`   ${chunk.text.replace(/\s+/g, " ").slice(0, 160)}...`);
  }

  console.log(
    `\nTimings: embed ${timings.embedMs}ms, search ${timings.searchMs}ms, mmr ${timings.mmrMs}ms, rerank ${timings.rerankMs}ms, total ${timings.totalMs}ms`
  );
}

main().catch((error) => {
  console.error(`\nFailed: ${error.message}`);
  process.exit(1);
});