import { Redis } from "@upstash/redis";

export const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
});

export async function saveLog(e) {
  const entry = {
    id: String(e.id || Math.random().toString(16).slice(2, 8)),
    ts: e.ts || new Date().toISOString(),
    level: ["INFO", "WARNING", "ERROR", "CRITICAL"].includes(e.level) ? e.level : "ERROR",
    component: String(e.component || "inconnu").slice(0, 50),
    message: String(e.message || "").slice(0, 500),
    stack: String(e.stack || "").slice(0, 3000),
    route: String(e.route || "").slice(0, 200),
    version: String(e.version || "").slice(0, 20),
    userAgent: String(e.userAgent || "").slice(0, 300),
    requestId: e.requestId ? String(e.requestId).slice(0, 20) : undefined,
    status: e.status,
    source: e.source || "client",
  };
  await redis.lpush("logs", entry);
  await redis.ltrim("logs", 0, 1999); // rotation : 2000 derniers logs

  if (["ERROR", "CRITICAL"].includes(entry.level) && process.env.DISCORD_WEBHOOK_URL) {
    await fetch(process.env.DISCORD_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `🔴 **${entry.level}** [${entry.component}] ${entry.message}\nRéf : ERR-${entry.id} · ${entry.ts}`,
      }),
    }).catch(() => {});
  }
  return entry;
}
