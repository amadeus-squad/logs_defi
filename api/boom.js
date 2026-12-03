import { randomUUID } from "node:crypto";
import { normalizeEvent, trace } from "../lib/events.js";
import { method, rate } from "../lib/http.js";
import { save } from "../lib/storage.js";
import { notify } from "../lib/alerts.js";

export default async function handler(req, res) {
  if (!method(req, res, "GET")) return;
  const traceId = trace(req.headers["x-trace-id"]);
  if (process.env.DEMO_MODE === "false") return res.status(404).json({ error: "Simulation indisponible." });
  if (!traceId || req.headers["x-sentinelle-demo"] !== "1") return res.status(400).json({ error: "Trace de simulation requise." });
  let reference = null;
  try {
    if (!await rate(req, res, "boom", 90, 15, 60)) return;
    try {
      throw new Error("Connexion à la base refusée (simulation)");
    } catch (error) {
      const event = normalizeEvent({
        id: randomUUID(), level: "CRITICAL", component: "db", message: error.message, stack: error.stack,
        traceId, route: "/api/boom", httpStatus: 500, requestId: traceId.slice(3),
        metadata: { endpoint: "/api/boom", method: "GET", operation: "Validation de commande", kind: "DatabaseError" },
      }, "server");
      const result = await save(event);
      reference = result.reference || null;
      if (reference) await notify(event, result.priority).catch(() => {});
    }
  } catch {
    // Availability of observability never changes the simulated response.
  }
  return res.status(500).json({ error: "La commande n’a pas pu être validée.", traceId, reference });
}
