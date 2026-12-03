import { admin } from "../lib/auth.js";
import { STATUSES, text } from "../lib/events.js";
import { json, method, mutation, unavailable } from "../lib/http.js";
import { auditHistory, fullEvents, snapshot, summary, updateIncident } from "../lib/storage.js";

export default async function handler(req, res) {
  if (!method(req, res, "GET", "PATCH")) return;
  const id = req.query?.id;
  if (typeof id !== "string" || !/^INC-[A-F\d]{32}$/.test(id)) {
    return res.status(400).json({ error: "Identifiant d’incident invalide." });
  }
  try {
    if (!await admin(req, res)) return;
    if (req.method === "GET") {
      const { events, incidents } = await snapshot();
      const incident = incidents.find((item) => item.id === id);
      if (!incident) return res.status(404).json({ error: "Cet incident a quitté la fenêtre de rétention." });
      const occurrences = events.filter((event) => event.incidentId === id)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      const selected = occurrences.find((event) => event.id === req.query?.event) || occurrences[0];
      const traces = selected?.traceId ? events.filter((item) => item.traceId === selected.traceId && item.id !== selected.id)
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp)).map(summary) : [];
      const companion = selected?.source === "server" && traces.find((item) => item.source === "browser");
      const [[event, browser], history] = await Promise.all([
        selected ? fullEvents([selected, companion].filter(Boolean)) : [], auditHistory(id),
      ]);
      return res.status(200).json({ incident: { ...incident, history }, occurrences: occurrences.map(summary),
        event, traces, traceBreadcrumbs: browser?.breadcrumbs || [] });
    }
    if (!mutation(req, res)) return;
    const body = json(req, res, 2048);
    if (!body) return;
    const action = { timestamp: new Date().toISOString() };
    if (Number.isInteger(body.step) && body.step >= 0 && body.step < 8 && typeof body.checked === "boolean") {
      Object.assign(action, { kind: "checklist", step: String(body.step), checked: body.checked });
    } else {
      const status = body.status;
      const note = text(body.note, 600);
      if ((status && (!STATUSES.includes(status) || status === "OPEN")) || (!status && !note)) {
        return res.status(400).json({ error: "Action d’incident invalide." });
      }
      Object.assign(action, { kind: "manual", status: status || undefined, note: note || undefined });
    }
    const result = await updateIncident(id, action);
    if (result === 0) return res.status(404).json({ error: "Incident introuvable." });
    if (result === -1) return res.status(409).json({ error: "Cette transition n’est plus disponible. Actualisez l’incident." });
    return res.status(200).json({ ok: true });
  } catch {
    return unavailable(res);
  }
}
