import { Router } from "express";
import { answerQuestion } from "../services/answerer.js";
import { estimateAskCost } from "../services/cost.js";

const router = Router();

router.post("/", async (req, res, next) => {
  try {
    const { query } = req.body || {};
    const result = await answerQuestion(query);

    result.cost = estimateAskCost(result);

    res.locals.log = {
      queryChars: result.query.length,
      outcome: result.status,
      reason: result.reason,
      topRerank: result.sources[0] ? result.sources[0].rerankScore : null,
      tokens: result.usage ? result.usage.totalTokens : 0,
      retrievalMs: result.timings.retrievalMs,
      llmMs: result.timings.llmMs,
      costUsd: Number(result.cost.total.toFixed(6)),
    };

    res.json(result);
  } catch (error) {
    next(error);
  }
});

export default router;