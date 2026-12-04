import { codeLocations, safePath, safeText as clean, VERSION } from "../lib/telemetry.js";
export { VERSION } from "../lib/telemetry.js";
const nativeFetch = window.fetch.bind(window);
const sessionId = newId();
const crumbs = [];
const captured = new WeakSet();
const boundaryErrors = new Map();
const contexts = new WeakMap();
const queue = [];
let timer;
let active = false;
let uninstall;

export function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const newTrace = () => "TR-" + newId();
const reference = (id) => "ERR-" + id.replaceAll("-", "").slice(0, 16).toUpperCase();
export function breadcrumb(category, message, metadata = {}) {
  crumbs.push({
    timestamp: new Date().toISOString(), category, message: clean(message, 140),
    metadata: { endpoint: safePath(metadata.endpoint), httpStatus: metadata.httpStatus },
  });
  if (crumbs.length > 24) crumbs.shift();
  return crumbs.at(-1);
}

export function normalizeError(error) {
  try {
    return { message: clean(error?.message, 500) || "Exception JavaScript",
      stack: clean(codeLocations(error?.stack), 3200), kind: clean(error?.name, 40) || "Error" };
  } catch {
    return { message: "Exception JavaScript", stack: "", kind: "Error" };
  }
}

export function markCaptured(error) {
  if (error && typeof error === "object") captured.add(error);
}

function errorOrigin(error) {
  const frame = error.stack.split("\n")[1]?.trim();
  return frame ? JSON.stringify([error.kind, error.message, frame]) : null;
}

export function markBoundaryError(error) {
  markCaptured(error);
  const origin = errorOrigin(normalizeError(error));
  if (!origin) return;
  clearTimeout(boundaryErrors.get(origin));
  boundaryErrors.set(origin, setTimeout(() => boundaryErrors.delete(origin), 120));
}

function schedule(delay = 0) {
  if (timer || active || !queue.length) return;
  timer = setTimeout(() => {
    timer = null;
    drain();
  }, delay);
}

async function drain() {
  const job = queue.shift();
  if (!job) return;
  active = true;
  let retry = 0;
  try {
    const response = await nativeFetch("/api/log", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(job.entry), keepalive: true, signal: AbortSignal.timeout(6000),
    });
    if (response.ok) {
      const receipt = await response.json();
      if (receipt.ok !== true || !/^ERR-[A-F\d]{16}$/.test(receipt.reference)) throw new Error();
      job.publish("sent", receipt.reference);
    } else if (response.status >= 500 || response.status === 429 || response.status === 409) {
      const wait = Number(response.headers.get("Retry-After")) || 0;
      retry = Math.min(60_000, Math.max(wait * 1000, 800 * 2 ** job.attempts)) + Math.random() * 300;
    } else {
      job.publish("failed");
    }
  } catch {
    retry = 800 * 2 ** job.attempts + Math.random() * 300;
  } finally {
    active = false;
    if (retry && ++job.attempts < 4) {
      job.publish("retrying");
      queue.unshift(job);
    } else if (retry) {
      job.publish("failed");
    }
    schedule(retry || 100);
  }
}

export function log(level, component, message, extra = {}) {
  const id = newId();
  const entry = {
    id, reference: reference(id), traceId: extra.traceId, sessionId,
    timestamp: new Date().toISOString(), level, component: clean(component, 50), message: clean(message, 500),
    stack: clean(codeLocations(extra.stack), 3200), componentStack: clean(codeLocations(extra.componentStack), 1800),
    route: safePath(window.location.pathname), version: VERSION, userAgent: clean(navigator.userAgent, 240),
    requestId: extra.requestId, httpStatus: extra.httpStatus, durationMs: extra.durationMs,
    breadcrumbs: [...crumbs], environment: import.meta.env?.MODE || "development",
    metadata: { kind: extra.kind, endpoint: safePath(extra.endpoint), operation: clean(extra.operation, 80), method: extra.method },
  };
  let snapshot = { state: "sending", reference: entry.reference };
  const listeners = new Set();
  const publish = (state, nextReference = snapshot.reference) => {
    snapshot = { state, reference: nextReference };
    listeners.forEach((listener) => listener());
  };
  const report = {
    id,
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    retry: () => {
      if (snapshot.state === "failed" && Date.now() - Date.parse(entry.timestamp) < 14 * 60_000 && queue.length < 20) {
        publish("retrying");
        queue.push({ entry, attempts: 2, publish });
        schedule(500);
        return true;
      }
      return false;
    },
  };
  if (queue.length < 20) {
    queue.push({ entry, attempts: 0, publish });
    schedule();
  } else publish("failed");
  return report;
}

export function rejectDeliberately(error, context) {
  contexts.set(error, context);
  void Promise.reject(error);
}

export function installHandlers() {
  if (uninstall) return uninstall;
  breadcrumb("navigation", location.pathname === "/admin" ? "Ouverture de la console" : "Ouverture de la boutique");
  const pending = new Set();
  const onError = (event) => {
    if (!event.message) return;
    const task = setTimeout(() => {
      pending.delete(task);
      const error = normalizeError(event.error);
      // React development can replay the same failing frame with a different Error object.
      if (captured.has(event.error) || boundaryErrors.has(errorOrigin(error)) || error.kind === "AbortError") return;
      markCaptured(event.error);
      log("ERROR", "global", error.message, error);
    }, 0);
    pending.add(task);
  };
  const onRejection = (event) => {
    const error = normalizeError(event.reason);
    if (captured.has(event.reason) || error.kind === "AbortError") return;
    markCaptured(event.reason);
    const context = contexts.get(event.reason);
    if (context) breadcrumb("recovery", "Ouverture de l’interface de secours");
    const report = log("ERROR", "promise", error.message, { ...error, kind: "UnhandledRejection", operation: context?.operation });
    context?.onReport?.(report);
  };
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  const cleanup = () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    pending.forEach(clearTimeout);
    if (uninstall === cleanup) uninstall = null;
  };
  uninstall = cleanup;
  return cleanup;
}

export async function monitoredFetch(input, init, options = {}) {
  let url;
  try {
    url = new URL(input instanceof Request ? input.url : input, document.baseURI);
  } catch {
    return nativeFetch(input, init);
  }
  if (url.origin !== location.origin || !url.pathname.startsWith("/api/") ||
      ["/api/log", "/api/logs", "/api/incidents", "/api/incident", "/api/health"].includes(url.pathname) ||
      url.pathname.startsWith("/api/auth/")) return nativeFetch(input, init);

  const endpoint = safePath(url.pathname);
  const method = init?.method || (input instanceof Request ? input.method : "GET");
  const traceId = options.traceId || newTrace();
  const started = performance.now();
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  if (!headers.has("x-trace-id")) headers.set("x-trace-id", traceId);
  const actualTrace = headers.get("x-trace-id");
  const context = { traceId: actualTrace, requestId: actualTrace.slice(3), endpoint, method, operation: options.operation };
  const publish = (level, message, extra) => {
    const report = log(level, options.component || "api", message, {
      ...context, durationMs: performance.now() - started, ...extra,
    });
    if (options.onReport) {
      try { options.onReport(report); } catch { /* The caller still receives the original fetch result. */ }
    }
  };
  breadcrumb("api.start", "Début de la requête", { endpoint });
  let response;
  try {
    response = await (options.transport || nativeFetch)(input, { ...init, headers });
  } catch (error) {
    const normalized = normalizeError(error);
    if (normalized.kind !== "AbortError" && !init?.signal?.aborted && !(input instanceof Request && input.signal.aborted)) {
      markCaptured(error);
      breadcrumb("api.network", "Échec de la requête réseau", { endpoint });
      if (options.onReport) breadcrumb("recovery", "Ouverture de l’interface de secours");
      publish("ERROR", `Échec réseau sur ${endpoint}`, { ...normalized, kind: "NetworkError" });
    }
    throw error;
  }
  breadcrumb("api.end", "Fin de la requête", { endpoint, httpStatus: response.status });
  if (response.status >= 500 || (response.status === 404 && options.reportNotFound)) {
    if (options.onReport) breadcrumb("recovery", "Ouverture de l’interface de secours");
    publish(response.status === 404 ? "WARNING" : "ERROR", `HTTP ${response.status} sur ${endpoint}`, {
      kind: "HTTPError", httpStatus: response.status,
    });
  }
  return response;
}
