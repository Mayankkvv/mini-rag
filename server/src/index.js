import express from "express";
import cors from "cors";
import { config } from "./config.js";
import documentsRouter from "./routes/documents.js";
import searchRouter from "./routes/search.js";
import askRouter from "./routes/ask.js";

const app = express();

app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: "1mb" }));

app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
  });
  next();
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "mini-rag-api",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/documents", documentsRouter);
app.use("/api/search", searchRouter);
app.use("/api/ask", askRouter);

app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  const message =
    status < 500 || err.expose ? err.message : "Internal server error";
  res.status(status).json({ error: message });
});

app.listen(config.port, (error) => {
  if (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
  console.log(`Server running on http://localhost:${config.port}`);
});