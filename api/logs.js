import { admin } from "../lib/auth.js";
import { json, method, mutation, unavailable } from "../lib/http.js";
import { LEVELS } from "../lib/events.js";
import { exportEventsById, findReference, fullEvents, matches, snapshot } from "../lib/storage.js";
import { EXPORT_BATCH } from "../lib/telemetry.js";

export default async function handler(req, res) {
  if (!method(req, res, "GET", "POST")) return;
  try {
    if (!await admin(req, res)) return;
    if (req.method === "POST") {
      if (!mutation(req, res)) return;
      const input = json(req, res, 4096);
      if (!input) return;
      const ids = input.ids;
      if (!Array.isArray(ids) || !ids.length || ids.length > EXPORT_BATCH ||
          new Set(ids).size !== ids.length ||
          ids.some((id) => typeof id !== "string" || !id.length || id.length > 80 || /[\u0000-\u001f]/.test(id))) {
        return res.status(400).json({ error: "Sélection d’événements invalide." });
      }
      const events = await exportEventsById(ids);
      if (events.length !== ids.length) {
        return res.status(409).json({ error: "Certains événements ont quitté la rétention. Actualisez la liste avant de réessayer." });
      }
      return res.status(200).json({ events });
    }
    const { q = "", level = "", component = "", source = "", hours = "0", page = "1", limit = "50" } = req.query || {};
    if (typeof q !== "string" || q.length > 200 || typeof component !== "string" || component.length > 50 ||
      (level && !LEVELS.includes(level)) || !["", "browser", "server"].includes(source) ||
      !["0", "1", "24", "168"].includes(hours) || typeof page !== "string" || typeof limit !== "string" ||
      !/^\d{1,4}$/.test(page) || !/^\d{1,3}$/.test(limit) ||
      !Number(page) || Number(limit) < 1 || Number(limit) > 100) {
      return res.status(400).json({ error: "Filtres invalides." });
    }
    const search = q.trim().toLowerCase();
    const indexed = /^err-[a-f\d]{16}$/.test(search) ? await findReference(search.toUpperCase()) : null;
    const events = indexed ? [indexed] : (await snapshot()).events;
    const since = Number(hours) ? Date.now() - Number(hours) * 3600_000 : 0;
    const result = events.filter((event) => (indexed || matches(event, search)) &&
      (!level || event.level === level) && (!component || event.component === component) &&
      (!source || event.source === source) && Date.parse(event.timestamp) >= since);
    const start = (Number(page) - 1) * Number(limit);
    const pageEvents = result.slice(start, start + Number(limit));
    return res.status(200).json({ events: indexed ? pageEvents : await fullEvents(pageEvents), total: result.length });
  } catch {
    return unavailable(res);
  }
}
