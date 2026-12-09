export function rateLimit({ windowMs, max, message }) {
  const hits = new Map();

  const cleaner = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, times] of hits) {
      const recent = times.filter((time) => time > cutoff);
      if (recent.length === 0) {
        hits.delete(key);
      } else {
        hits.set(key, recent);
      }
    }
  }, windowMs);
  cleaner.unref();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || "unknown";
    const recent = (hits.get(key) || []).filter(
      (time) => time > now - windowMs
    );

    if (recent.length >= max) {
      const retryAfter = Math.max(
        1,
        Math.ceil((recent[0] + windowMs - now) / 1000)
      );
      res.set("Retry-After", String(retryAfter));
      res.status(429).json({
        error: `${message} Please try again in ${retryAfter} seconds.`,
        retryAfterSeconds: retryAfter,
      });
      return;
    }

    recent.push(now);
    hits.set(key, recent);
    res.set("X-RateLimit-Limit", String(max));
    res.set("X-RateLimit-Remaining", String(max - recent.length));
    next();
  };
}