import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { rateLimit } from "./middleware/rateLimit.js";
import { touchIndex } from "./services/keepalive.js";
import documentsRouter from "./routes/documents.js";
import searchRouter from "./routes/search.js";
import askRouter from "./routes/ask.js";

const app = express();
const cors = require("cors");

app.use(cors({
  origin: "https://mini-rag-mayank231.vercel.app",
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

app.set("trust proxy", config.trustProxy);
app.disable("x-powered-by");

app.use(requestLogger);
app.use(cors({ origin: config.clientOrigins }));
app.use(express.json({ limit: "1mb" }));

const askLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.askPerWindow,
  message: "You are asking questions too quickly.",
});

const ingestLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.ingestPerWindow,
  message: "Documents are being added too quickly.",
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "mini-rag-api",
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/keepalive", async (req, res, next) => {
  try {
    const result = await touchIndex();
    res.json({
      status: "ok",
      qdrantMs: result.ms,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

app.post(["/api/ask", "/api/search"], askLimiter);
app.post("/api/documents", ingestLimiter);

app.use("/api/documents", documentsRouter);
app.use("/api/search", searchRouter);
app.use("/api/ask", askRouter);

app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((err, req, res, next) => {
  let status = err.status || 500;
  let message =
    status < 500 || err.expose ? err.message : "Internal server error";

  if (err.type === "entity.parse.failed") {
    status = 400;
    message = "The request body is not valid JSON.";
  } else if (err.type === "entity.too.large") {
    status = 413;
    message = "The request is too large.";
  }

  if (status >= 500) {
    console.error(
      JSON.stringify({
        time: new Date().toISOString(),
        level: "error",
        id: req.id,
        message: err.message,
        stack: err.stack,
      })
    );
  }

  res.status(status).json({ error: message });
});

app.listen(config.port, (error) => {
  if (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
  console.log(`Server running on http://localhost:${config.port}`);
});