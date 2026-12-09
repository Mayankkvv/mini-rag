import { config } from "../config.js";
import { qdrant } from "../clients.js";

export async function touchIndex() {
  const startedAt = Date.now();

  const page = await qdrant.scroll(config.qdrant.collection, {
    limit: 1,
    with_payload: false,
    with_vector: false,
  });

  return { points: page.points.length, ms: Date.now() - startedAt };
}