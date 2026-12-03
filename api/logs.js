import { redis } from "./_redis.js";

export default async function handler(req, res) {
  if (!process.env.ADMIN_KEY || req.headers["x-admin-key"] !== process.env.ADMIN_KEY)
    return res.status(401).json({ error: "Non autorisé" });
  const logs = await redis.lrange("logs", 0, 1999); // du plus récent au plus ancien
  res.status(200).json(logs);
}
