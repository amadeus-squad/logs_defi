import { MAX_AGE, LEVELS, normalizeEvent, uuid } from "../lib/events.js";
import { json, method, rate, unavailable } from "../lib/http.js";
import { save } from "../lib/storage.js";
import { notify } from "../lib/alerts.js";

export default async function handler(req, res) {
  if (!method(req, res, "POST")) return;
  const body = json(req, res);
  if (!body) return;
  const age = Date.now() - Date.parse(body.timestamp);
  if (!uuid(body.id) || typeof body.timestamp !== "string" || body.timestamp.length > 40 ||
      !Number.isFinite(age) || age > MAX_AGE || age < -60_000 ||
      !LEVELS.includes(body.level) || typeof body.message !== "string" || !body.message.trim() ||
      typeof body.component !== "string" || !body.component.trim()) {
    return res.status(400).json({ error: "Rapport invalide ou expiré." });
  }
  try {
    if (!await rate(req, res, "ingest", 500, 90, 60)) return;
    const event = normalizeEvent(body, "browser");
    const result = await save(event);
    if (result.state === "collision") return res.status(409).json({ error: "Référence déjà attribuée." });
    if (result.state === "expired") return res.status(410).json({ error: "Rapport arrivé en fin de rétention." });
    if (result.state === "inserted") await notify(event, result.priority).catch(() => {});
    return res.status(result.state === "inserted" ? 201 : 200).json({ ok: true, reference: result.reference });
  } catch {
    return unavailable(res);
  }
}
