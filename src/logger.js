export const VERSION = "1.0.0";
const STORAGE_KEY = "logs_defi_entries";
const MAX_LOGS = 500;
const VALID_LEVELS = ["INFO", "WARNING", "ERROR", "CRITICAL"];

// Capturé AVANT le wrapper de fetch, pour ne pas boucler à l'infini
const nativeFetch = window.fetch.bind(window);

const newId = () => Math.random().toString(16).slice(2, 8);

function normalizeEntry(e = {}) {
  return {
    id: String(e.id || newId()),
    ts: e.ts || new Date().toISOString(),
    level: VALID_LEVELS.includes(e.level) ? e.level : "ERROR",
    component: String(e.component || "inconnu").slice(0, 50),
    message: String(e.message || "").slice(0, 500),
    stack: e.stack ? String(e.stack).slice(0, 3000) : "",
    route: String(e.route || window.location.pathname).slice(0, 200),
    version: String(e.version || VERSION).slice(0, 20),
    userAgent: String(e.userAgent || navigator.userAgent).slice(0, 300),
    requestId: e.requestId ? String(e.requestId).slice(0, 20) : undefined,
    status: e.status,
    source: e.source || "client",
  };
}

export function getStoredLogs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLogLocal(entry) {
  try {
    const logs = getStoredLogs();
    logs.unshift(entry);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(logs.slice(0, MAX_LOGS)));
  } catch {
    // Ignore les erreurs si localStorage est indisponible ou plein
  }
}

export function clearStoredLogs() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore si localStorage est indisponible
  }
}

export function log(level, component, message, extra = {}) {
  const entry = normalizeEntry({
    level,
    component,
    message,
    ...extra,
  });

  saveLogLocal(entry);

  nativeFetch("/api/log", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entry),
    keepalive: true,
  }).catch(() => {});

  return entry; // l'id sert de référence « ERR-xxxxxx »
}

export function installHandlers() {
  window.addEventListener("error", (e) =>
    log("ERROR", "global", e.message, { stack: e.error?.stack })
  );
  window.addEventListener("unhandledrejection", (e) =>
    log("ERROR", "promise", e.reason?.message || e.reason, { stack: e.reason?.stack })
  );

  window.fetch = async (...args) => {
    const requestId = newId();
    const url = (typeof args[0] === "string" ? args[0] : args[0]?.url) || "";
    try {
      const res = await nativeFetch(...args);
      if (!res.ok && !url.startsWith("/api/log"))
        log("ERROR", "api", `HTTP ${res.status} sur ${url}`, { status: res.status, requestId });
      return res;
    } catch (err) {
      log("CRITICAL", "api", `Réseau injoignable : ${url}`, { stack: err.stack, requestId });
      throw err;
    }
  };
}
