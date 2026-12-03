import { admin } from "../lib/auth.js";
import { alertConfigured } from "../lib/alerts.js";
import { environment, RETENTION, VERSION } from "../lib/events.js";
import { method, unavailable } from "../lib/http.js";
import { key, redis } from "../lib/redis.js";
import { snapshot, summary } from "../lib/storage.js";

export default async function handler(req, res) {
  if (!method(req, res, "GET")) return;
  try {
    if (!await admin(req, res)) return;
    const [{ events, incidents }, alerts] = await Promise.all([
      snapshot(), redis().lrange(key("alerts"), 0, 99),
    ]);
    return res.status(200).json({
      events: events.map(summary),
      incidents: incidents.map(({ checklist, resolutionNote, ...incident }) => incident),
      alerts, config: { version: VERSION, environment, retention: RETENTION, discord: alertConfigured(),
        serverDemo: process.env.DEMO_MODE !== "false" },
    });
  } catch {
    return unavailable(res);
  }
}
