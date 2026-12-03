import { key, redis } from "./redis.js";

export const alertConfigured = () => Boolean(process.env.DISCORD_WEBHOOK_URL);

export async function notify(event, priority) {
  if (!alertConfigured() || !["ERROR", "CRITICAL"].includes(event.level)) return;
  const configured = (process.env.DISCORD_LEVELS || "ERROR,CRITICAL").split(",").map((level) => level.trim());
  if (!configured.includes(event.level)) return;
  // Distinct priority signals can pass independently of routine occurrences.
  const cooldown = key(`alert:cooldown:${event.fingerprint}:${priority || "standard"}`);
  if (!await redis().set(cooldown, "1", { nx: true, ex: 300 })) return;
  const link = trustedLink(event.reference);
  let status = "failed";
  try {
    const webhook = new URL(process.env.DISCORD_WEBHOOK_URL);
    if (webhook.protocol === "https:" && ["discord.com", "discordapp.com"].includes(webhook.hostname) &&
        /^\/api\/webhooks\//.test(webhook.pathname)) {
      const response = await fetch(webhook, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(2500),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          allowed_mentions: { parse: [] },
          content: [
            `**Sentinelle | ${event.level} | ${event.component}**`, event.message,
            [event.reference, event.traceId, event.incidentId].filter(Boolean).join(" · "),
            event.timestamp, link,
          ].filter(Boolean).join("\n"),
        }),
      });
      if (response.ok) status = "sent";
      await response.body?.cancel().catch(() => {});
    }
  } catch {
    // Alert delivery is independent of event persistence.
  }
  await redis().multi().lpush(key("alerts"), {
    reference: event.reference, incidentId: event.incidentId, level: event.level,
    component: event.component, timestamp: new Date().toISOString(), priority: priority || "standard", status,
  }).ltrim(key("alerts"), 0, 99).exec();
}

function trustedLink(reference) {
  try {
    const url = new URL(process.env.PUBLIC_APP_URL);
    if (url.protocol !== "https:" || url.username || url.password) return "";
    return new URL(`/admin?reference=${encodeURIComponent(reference)}`, url.origin).href;
  } catch {
    return "";
  }
}
