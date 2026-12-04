import { createHash, randomUUID } from "node:crypto";
import { codeLocations, safePath, safeText, VERSION } from "./telemetry.js";
export { VERSION } from "./telemetry.js";

export const LEVELS = ["INFO", "WARNING", "ERROR", "CRITICAL"];
export const STATUSES = ["OPEN", "INVESTIGATING", "RESOLVED", "REOPENED"];
export const RETENTION = 2000;
export const MAX_AGE = 15 * 60_000;
export const environment = process.env.VERCEL_ENV || (process.env.NODE_ENV === "production" ? "production" : "development");
export const uuid = (value) => typeof value === "string" && /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(value) ? value.toLowerCase() : null;
export const trace = (value) => typeof value === "string" && /^TR-/i.test(value) && uuid(value.slice(3)) ? "TR-" + uuid(value.slice(3)) : null;
export const record = (value) => value && typeof value === "object" && !Array.isArray(value);
export const text = safeText;
const iso = (value) => typeof value === "string" && value.length <= 40 && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
const number = (value, min, max) => Number.isFinite(value) && value >= min && value <= max ? Math.round(value) : null;
const safeKinds = ["TypeError", "ReferenceError", "NetworkError", "UnhandledRejection", "DatabaseError", "HTTPError", "Error"];
const categories = ["navigation", "ui.click", "cart", "api.start", "api.end", "api.network", "recovery", "operation"];
const methods = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"];
export const eventReference = (id) => "ERR-" + id.replaceAll("-", "").slice(0, 16).toUpperCase();
const normalize = (value) => value.toLowerCase()
  .replace(/\b[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\b/g, ":id")
  .replace(/\b\d{4}-\d\d-\d\dt\d\d:\d\d:\d\d(?:\.\d+)?z\b/g, ":date")
  .replace(/\b\d+\b/g, ":n").replace(/\s+/g, " ").trim();

export function normalizeEvent(input, source) {
  const legacy = source === "legacy";
  const id = legacy ? text(input.id, 80) : uuid(input.id) || randomUUID();
  const timestamp = iso(input.timestamp || input.ts) || new Date().toISOString();
  const reference = legacy ? "ERR-" + id.toUpperCase() : eventReference(id);
  const metadata = record(input.metadata) ? input.metadata : {};
  const e = {
    id, reference, timestamp, ingestedAt: legacy ? timestamp : new Date().toISOString(),
    level: LEVELS.includes(input.level) ? input.level : "ERROR",
    source: legacy ? (input.source === "serveur" ? "server" : "browser") : source,
    component: text(input.component, 50) || "inconnu",
    message: text(input.message, 500) || "Erreur sans message",
    stack: text(codeLocations(input.stack), 3200) || null, componentStack: text(codeLocations(input.componentStack), 1800) || null,
    route: safePath(input.route), version: legacy ? text(input.version, 20) : VERSION,
    userAgent: text(input.userAgent, 240) || null,
    traceId: trace(input.traceId), sessionId: uuid(input.sessionId),
    requestId: uuid(input.requestId) || (legacy ? text(input.requestId, 20) || null : null),
    httpStatus: number(input.httpStatus ?? input.status, 100, 599),
    durationMs: number(input.durationMs, 0, 300_000),
    breadcrumbs: Array.isArray(input.breadcrumbs) ? input.breadcrumbs.slice(-24).filter((b) =>
      record(b) && categories.includes(b.category) && iso(b.timestamp)).map((b) => ({
        timestamp: iso(b.timestamp), category: b.category, message: text(b.message, 140),
        metadata: { endpoint: safePath(b.metadata?.endpoint), httpStatus: number(b.metadata?.httpStatus, 100, 599) },
      })) : [],
    metadata: {
      kind: safeKinds.includes(metadata.kind) ? metadata.kind : "Error",
      endpoint: safePath(metadata.endpoint), method: methods.includes(metadata.method) ? metadata.method : null,
      operation: text(metadata.operation, 80),
    },
    environment: legacy ? "historique" : environment,
  };
  const frames = !e.httpStatus && e.stack ? e.stack.split("\n").slice(1, 3)
    .map((frame) => normalize(frame.replace(/-[\w-]{8}(?=\.js:)/g, "").replace(/:\d+:\d+/g, ""))) : [];
  const signature = [e.source, normalize(e.component), e.metadata.kind, normalize(e.message),
    e.httpStatus, normalize(e.metadata.endpoint), frames];
  e.fingerprint = createHash("sha256").update(JSON.stringify(signature)).digest("hex").slice(0, 32);
  e.incidentId = "INC-" + e.fingerprint.toUpperCase();
  return e;
}
