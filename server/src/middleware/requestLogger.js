import { randomUUID } from "node:crypto";

export function requestLogger(req, res, next) {
  const id = randomUUID().slice(0, 8);
  const startedAt = Date.now();

  req.id = id;
  res.set("X-Request-Id", id);

  res.on("finish", () => {
    const level =
      res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";

    console.log(
      JSON.stringify({
        time: new Date().toISOString(),
        level,
        id,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        ms: Date.now() - startedAt,
        ip: req.ip,
        ...(res.locals.log || {}),
      })
    );
  });

  next();
}