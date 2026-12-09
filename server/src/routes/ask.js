import { Router } from "express";
import { answerQuestion } from "../services/answerer.js";

const router = Router();

router.post("/", async (req, res, next) => {
  try {
    const { query } = req.body || {};
    res.json(await answerQuestion(query));
  } catch (error) {
    next(error);
  }
});

export default router;