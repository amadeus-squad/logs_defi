import { redis } from "../lib/redis.js";
import { method } from "../lib/http.js";

export default async function handler(req, res) {
  if (!method(req, res, "GET")) return;
  try {
    if (await redis().ping() !== "PONG") throw new Error();
    return res.status(200).json({ application: true, storage: true });
  } catch {
    return res.status(503).json({ application: true, storage: false });
  }
}
