import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "../src/config.js";
import { answerQuestion } from "../src/services/answerer.js";
import { estimateAskCost } from "../src/services/cost.js";
import { getIndexStats } from "../src/services/ingest.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const evalDir = path.join(here, "..", "eval");
const DELAY_MS = 2500;

function normalize(text) {
  return String(text)
    .toLowerCase()
    .replace(/,/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function containsAll(text, phrases) {
  const haystack = normalize(text);
  return phrases.every((phrase) => haystack.includes(normalize(phrase)));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function ratio(part, total) {
  return total === 0 ? 0 : part / total;
}

function mean(values) {
  return values.length === 0
    ? 0
    : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function pct(value) {
  return `${Math.round(value * 100)}%`;
}

function oneLine(text, max = 240) {
  const flat = String(text).replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 3)}...` : flat;
}

function failedCase(testCase, message) {
  return {
    id: testCase.id,
    question: testCase.question,
    answerable: testCase.answerable,
    status: "error",
    reason: oneLine(message, 120),
    answer: "",
    topRerank: null,
    rerankApplied: true,
    totalMs: 0,
    tokens: 0,
    costUsd: 0,
    hit: false,
    precisionAt1: 0,
    precisionAtK: 0,
    citationPrecision: 0,
    correct: false,
    passed: false,
  };
}

async function evaluateCase(testCase) {
  const result = await answerQuestion(testCase.question);
  const cost = estimateAskCost(result);

  const base = {
    id: testCase.id,
    question: testCase.question,
    answerable: testCase.answerable,
    status: result.status,
    reason: result.reason,
    answer: result.answer,
    topRerank: result.sources[0] ? result.sources[0].rerankScore : null,
    rerankApplied: result.pipeline.rerankApplied,
    totalMs: result.timings.totalMs,
    tokens: result.usage ? result.usage.totalTokens : 0,
    costUsd: cost.total,
  };

  if (!testCase.answerable) {
    return {
      ...base,
      hit: false,
      precisionAt1: 0,
      precisionAtK: 0,
      citationPrecision: 0,
      correct: false,
      passed: result.status === "no_answer",
    };
  }

  const isRelevant = (source) => containsAll(source.text, [testCase.evidence]);
  const retrieved = result.sources;
  const relevantRetrieved = retrieved.filter(isRelevant);
  const cited = retrieved.filter((source) => source.cited);
  const citedRelevant = cited.filter(isRelevant);
  const correct =
    result.status === "answered" &&
    containsAll(result.answer, testCase.answerKeywords);

  return {
    ...base,
    hit: relevantRetrieved.length > 0,
    precisionAt1: retrieved.length > 0 && isRelevant(retrieved[0]) ? 1 : 0,
    precisionAtK:
      retrieved.length === 0 ? 0 : relevantRetrieved.length / retrieved.length,
    citationPrecision:
      cited.length === 0 ? 0 : citedRelevant.length / cited.length,
    correct,
    passed: correct && citedRelevant.length > 0,
  };
}

function summarize(results) {
  const answerable = results.filter((item) => item.answerable);
  const unanswerable = results.filter((item) => !item.answerable);

  return {
    counts: {
      answerable: answerable.length,
      unanswerable: unanswerable.length,
      passed: answerable.filter((item) => item.passed).length,
      hits: answerable.filter((item) => item.hit).length,
      refusals: unanswerable.filter((item) => item.passed).length,
    },
    answerSuccess: ratio(
      answerable.filter((item) => item.passed).length,
      answerable.length
    ),
    recallAtK: ratio(
      answerable.filter((item) => item.hit).length,
      answerable.length
    ),
    precisionAt1: mean(answerable.map((item) => item.precisionAt1)),
    precisionAtK: mean(answerable.map((item) => item.precisionAtK)),
    citationPrecision: mean(answerable.map((item) => item.citationPrecision)),
    refusalAccuracy: ratio(
      unanswerable.filter((item) => item.passed).length,
      unanswerable.length
    ),
    meanLatencyMs: mean(results.map((item) => item.totalMs)),
    meanTokens: mean(results.map((item) => item.tokens)),
    meanCostUsd: mean(results.map((item) => item.costUsd)),
    rerankFallbacks: results.filter((item) => !item.rerankApplied).length,
  };
}

function buildReport(results, summary, stats) {
  const { counts } = summary;
  const k = config.retrieval.rerankTopN;
  const lines = [];
  const add = (line = "") => lines.push(line);

  add("# Evaluation results");
  add();
  add(`- Run date: ${new Date().toISOString()}`);
  add(`- Index: ${stats.points} chunks in \`${stats.collection}\``);
  add(
    `- Chunking: ${config.chunking.sizeTokens} tokens with ${config.chunking.overlapTokens} tokens of overlap`
  );
  add(
    `- Retrieval: top ${config.retrieval.candidates} by vector similarity, MMR (lambda ${config.retrieval.mmrLambda}) keeps ${config.retrieval.mmrTopK}, reranker keeps ${k}`
  );
  add(
    `- Models: ${config.gemini.embedModel} (embeddings), ${config.cohere.rerankModel} (rerank), ${config.groq.model} (answers)`
  );
  add();
  add("## Summary");
  add();
  add("| Metric | Result |");
  add("| --- | --- |");
  add(
    `| Answer success (correct and cited) | ${counts.passed}/${counts.answerable} (${pct(summary.answerSuccess)}) |`
  );
  add(
    `| Recall@${k} (evidence chunk was returned) | ${counts.hits}/${counts.answerable} (${pct(summary.recallAtK)}) |`
  );
  add(`| Precision@1 (top chunk has the evidence) | ${pct(summary.precisionAt1)} |`);
  add(`| Precision@${k} (share of returned chunks with the evidence) | ${pct(summary.precisionAtK)} |`);
  add(`| Citation precision (share of cited sources with the evidence) | ${pct(summary.citationPrecision)} |`);
  add(
    `| Correct refusals (unanswerable questions) | ${counts.refusals}/${counts.unanswerable} (${pct(summary.refusalAccuracy)}) |`
  );
  add(`| Mean latency | ${Math.round(summary.meanLatencyMs)} ms |`);
  add(`| Mean tokens per question | ${Math.round(summary.meanTokens)} |`);
  add(`| Mean estimated cost per question | $${summary.meanCostUsd.toFixed(5)} |`);
  add();

  if (summary.rerankFallbacks > 0) {
    add(
      `> Warning: the reranker was unavailable for ${summary.rerankFallbacks} question(s), so those used vector order. Wait a minute and run the evaluation again.`
    );
    add();
  }

  add("## Cases");
  add();
  add("| Case | Question | Expected | Outcome | Top rerank score | Result | Latency |");
  add("| --- | --- | --- | --- | --- | --- | --- |");
  for (const item of results) {
    const outcome = `${item.status}${item.reason ? ` (${item.reason})` : ""}`;
    const score = item.topRerank === null ? "n/a" : item.topRerank.toFixed(2);
    add(
      `| ${item.id} | ${item.question} | ${item.answerable ? "answer" : "refuse"} | ${outcome} | ${score} | ${item.passed ? "PASS" : "FAIL"} | ${item.totalMs} ms |`
    );
  }
  add();

  add("## Answers");
  add();
  for (const item of results) {
    add(`**${item.id}.** ${oneLine(item.answer) || "(no answer text)"}`);
    add();
  }

  add("## How to read these numbers");
  add();
  add(
    "- A chunk is relevant when it contains the gold evidence sentence from the source document."
  );
  add(
    `- Precision@${k} is naturally low when only one chunk holds the fact, because up to ${k} chunks are returned.`
  );
  add(
    "- Answer success uses keyword matching, not a human or model judge, so it is strict about wording and blind to paraphrase."
  );
  add(
    "- The index is small, so recall is easier to achieve than it would be on a large corpus."
  );

  return lines.join("\n");
}

async function main() {
  const gold = JSON.parse(
    await readFile(path.join(evalDir, "gold.json"), "utf8")
  );
  const stats = await getIndexStats();

  console.log(`Running ${gold.length} cases against ${stats.points} indexed chunks\n`);

  const results = [];
  for (const [index, testCase] of gold.entries()) {
    let outcome;
    try {
      outcome = await evaluateCase(testCase);
    } catch (error) {
      outcome = failedCase(testCase, error.message);
    }
    results.push(outcome);

    console.log(
      `${outcome.passed ? "PASS" : "FAIL"}  ${outcome.id}  ${outcome.status}${outcome.reason ? ` (${outcome.reason})` : ""}  ${outcome.totalMs}ms`
    );

    if (index < gold.length - 1) {
      await sleep(DELAY_MS);
    }
  }

  const summary = summarize(results);
  const { counts } = summary;
  const k = config.retrieval.rerankTopN;

  await writeFile(
    path.join(evalDir, "results.md"),
    `${buildReport(results, summary, stats)}\n`
  );
  await writeFile(
    path.join(evalDir, "results.json"),
    `${JSON.stringify({ summary, results }, null, 2)}\n`
  );

  const date = new Date().toISOString().slice(0, 10);
  const line = `Latest run (${date}): answer success ${counts.passed}/${counts.answerable}, recall@${k} ${counts.hits}/${counts.answerable}, precision@1 ${pct(summary.precisionAt1)}, citation precision ${pct(summary.citationPrecision)}, correct refusals ${counts.refusals}/${counts.unanswerable}.`;

  console.log("\nSummary");
  console.log(`  ${line}`);
  console.log("\nFull report written to server/eval/results.md");
  if (summary.rerankFallbacks > 0) {
    console.log(
      `\nWarning: the reranker was unavailable for ${summary.rerankFallbacks} question(s). Wait a minute and run again.`
    );
  }
}

main().catch((error) => {
  console.error(`\nFailed: ${error.message}`);
  process.exit(1);
});