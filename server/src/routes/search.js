import { Router } from "express";
import { retrieve } from "../services/retriever.js";

const router = Router();

router.post("/", async (req, res, next) => {
  try {
    const { query } = req.body || {};
    res.json(await retrieve(query));
  } catch (error) {
    next(error);
  }
});

export default router;