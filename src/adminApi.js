export async function api(path, options = {}) {
  const { body, method = "GET", signal } = options;
  const timeout = AbortSignal.timeout(12_000);
  let response;
  try {
    response = await fetch(path, {
      method, signal: signal ? AbortSignal.any([signal, timeout]) : timeout, cache: "no-store",
      headers: method !== "GET" ? { "Content-Type": "application/json", "x-sentinelle-action": "1" } : undefined,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    if (error.name === "TimeoutError") throw new Error("L’API met trop de temps à répondre. Réessayez.");
    throw new Error("Connexion indisponible. Vérifiez votre réseau puis réessayez.");
  }
  let result;
  try { result = await response.json(); }
  catch {
    throw Object.assign(new Error("Réponse inattendue de l’API."), { status: response.status });
  }
  if (!response.ok) throw Object.assign(new Error(result?.error || "L’API a rencontré une erreur."), { status: response.status });
  if (!result || typeof result !== "object") throw new Error("Réponse inattendue de l’API.");
  return result;
}

export function download(name, data, mime = "application/json") {
  const url = URL.createObjectURL(new Blob([data], { type: `${mime};charset=utf-8` }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const csv = (events) => {
  const fields = ["reference", "id", "timestamp", "level", "source", "component", "message", "route", "httpStatus", "traceId", "incidentId", "fingerprint"];
  const cell = (value) => {
    let string = String(value ?? "");
    if (/^\s*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(string)) string = "'" + string;
    return '"' + string.replaceAll('"', '""') + '"';
  };
  return "\uFEFF" + [fields.join(";"), ...events.map((event) => fields.map((field) => cell(event[field])).join(";"))].join("\r\n");
};
