export const VERSION = "1.0.0";

// Capturé AVANT le wrapper de fetch, pour ne pas boucler à l'infini
const nativeFetch = window.fetch.bind(window);

const newId = () => Math.random().toString(16).slice(2, 8);

export function log(level, component, message, extra = {}) {
  const entry = {
    id: newId(),
    ts: new Date().toISOString(),
    level,
    component,
    message: String(message),
    route: window.location.pathname,
    version: VERSION,
    userAgent: navigator.userAgent,
    ...extra,
  };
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
    const url = typeof args[0] === "string" ? args[0] : args[0]?.url;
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
