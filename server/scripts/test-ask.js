import { answerQuestion } from "../src/services/answerer.js";

const query = process.argv.slice(2).join(" ").trim();

if (!query) {
  console.error('Usage: node scripts/test-ask.js "your question"');
  process.exit(1);
}

async function main() {
  const result = await answerQuestion(query);

  console.log(`Question: ${result.query}\n`);
  console.log(
    `Status: ${result.status}${result.reason ? ` (${result.reason})` : ""}`
  );
  console.log(`\nAnswer:\n${result.answer}\n`);

  console.log("Sources:");
  for (const source of result.sources) {
    const mark = source.cited ? "cited " : "unused";
    const score =
      source.rerankScore === null ? "n/a" : source.rerankScore.toFixed(4);
    console.log(
      `  [${source.number}] ${mark} | ${source.title} > ${source.section} (part ${source.position}/${source.totalChunks}) | rerank ${score}`
    );
  }

  if (result.usage) {
    console.log(
      `\nTokens: ${result.usage.promptTokens} prompt + ${result.usage.completionTokens} completion = ${result.usage.totalTokens} (${result.model})`
    );
  } else {
    console.log("\nTokens: none used (the language model was not called)");
  }

  const t = result.timings;
  console.log(
    `Timings: embed ${t.embedMs}ms, search ${t.searchMs}ms, rerank ${t.rerankMs}ms, llm ${t.llmMs}ms, total ${t.totalMs}ms`
  );
}

main().catch((error) => {
  console.error(`\nFailed: ${error.message}`);
  process.exit(1);
});