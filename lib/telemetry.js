export const VERSION = "2.0.0";
export const EXPORT_BATCH = 40;
export const FULL_EXPORT_LIMIT = 500;

export function codeLocations(stack) {
  if (typeof stack !== "string") return "";
  return stack.replace(/\b(?:https?|file):\/\/[^\s"'<>)]*?\/([\w.-]+\.[cm]?[jt]sx?)(?:\?[^\s:)]*)?(:\d+:\d+)/gi,
    (_, file, position) => file + position);
}

export function safeText(value, length) {
  if (typeof value !== "string") return "";
  return value.slice(0, length * 2)
    .replace(/(?:https?|file):\/\/[^\s"'<>]+/gi, "[URL masquée]")
    .replace(/(\/(?:[\w.%~/-]*))\?[^\s"'<>]*/g, "$1")
    .replace(/\b(?:set-cookie|cookie|authorization)["']?\s*[:=][^\r\n]*/gi, "[donnée masquée]")
    .replace(/\b(?:password|mot de passe|admin_key|credential|secret|token|api[_-]?key|session|webhook)["']?\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi, "[donnée masquée]")
    .replace(/\b(?:Bearer|Basic)\s+[\w.~+\/=-]+|\beyJ[\w-]+\.[\w-]+\.[\w-]+\b|\b[A-Z\d._%+-]+@[A-Z\d.-]+\.[A-Z]{2,}\b/gi, "[donnée masquée]")
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").slice(0, length).trim();
}

export function safePath(value) {
  if (typeof value !== "string" || !/^\/(?!\/)/.test(value)) return "";
  let path = value.slice(0, 512).split(/[?#]/)[0];
  try { path = decodeURIComponent(path); } catch { /* Keep an invalid escape as text. */ }
  return safeText(path.split(/[?#]/)[0]
    .replace(/\/(token|secret|password|api[-_]?key|webhook)\/[^/]+/gi, "/$1/[masqué]"), 160);
}
