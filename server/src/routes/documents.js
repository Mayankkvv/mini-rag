import { Router } from "express";
import { ingestDocument, getIndexStats } from "../services/ingest.js";

const router = Router();

router.post("/", async (req, res, next) => {
  try {
    const { text, title, source } = req.body || {};
    const result = await ingestDocument({ text, title, source });
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

router.get("/stats", async (req, res, next) => {
  try {
    res.json(await getIndexStats());
  } catch (error) {
    next(error);
  }
});

export default router;