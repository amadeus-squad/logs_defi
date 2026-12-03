import { useState, useSyncExternalStore } from "react";

export const severity = { INFO: "Information", WARNING: "Avertissement", ERROR: "Erreur", CRITICAL: "Critique" };
export const statuses = { OPEN: "Nouveau", INVESTIGATING: "En investigation", RESOLVED: "Résolu", REOPENED: "Réouvert" };
export const sources = { browser: "Navigateur", server: "Serveur" };
export const date = (value) => value ? new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "short", timeStyle: "medium", timeZone: "UTC",
}).format(new Date(value)) : "—";
export const readPreference = (name, fallback) => {
  try { return localStorage.getItem(`sentinelle:${name}`) ?? fallback; } catch { return fallback; }
};
export const preference = (name, value) => {
  try { localStorage.setItem(`sentinelle:${name}`, value); } catch { /* Preference stays valid for the current view. */ }
};

export function Brand({ shop = false }) {
  return <span className="brand"><svg aria-hidden="true" viewBox="0 0 36 36" fill="none">
    <path d="M18 3 31 8v9c0 8-5 13-13 16C10 30 5 25 5 17V8l13-5Z" stroke="currentColor" strokeWidth="2"/>
    <path d="M9 18h6l3-6 4 11 2-5h3" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
  </svg><span>{shop ? "Sillage" : "Sentinelle"}<small>{shop ? "Boutique de plein air" : "Observatoire des erreurs"}</small></span></span>;
}

export function ThemeControl() {
  const theme = useSyncExternalStore(watchTheme, getTheme);
  return <label className="theme">Thème <select aria-label="Thème" value={theme} onChange={(event) => {
    const value = event.target.value;
    document.documentElement.dataset.theme = value;
    preference("theme", value);
    window.dispatchEvent(new Event("sentinelle-theme"));
  }}><option value="system">Système</option><option value="light">Clair</option><option value="dark">Sombre</option></select></label>;
}
const getTheme = () => document.documentElement.dataset.theme || "system";
function watchTheme(listener) {
  window.addEventListener("sentinelle-theme", listener);
  return () => window.removeEventListener("sentinelle-theme", listener);
}

export function Badge({ value }) {
  return <span className={`badge ${value}`}>{severity[value] || statuses[value] || value}</span>;
}

export function Recovery({ report, title, children, onRetry, onHome }) {
  const [feedback, setFeedback] = useState("");
  const snapshot = useSyncExternalStore(report?.subscribe || emptySubscribe, report?.getSnapshot || emptySnapshot);
  return <section className="recovery" aria-label={title}>
    <h3 role="alert">{title}</h3><p>{children}</p>
    {snapshot && <div className="report-status">
      <span>{snapshot.state === "sent" ? "Référence" : "Référence provisoire"} <code>{snapshot.reference}</code></span>
      <button className="quiet" disabled={snapshot.state !== "sent"} onClick={async () => {
        try { await navigator.clipboard.writeText(report.getSnapshot().reference); setFeedback("Référence copiée."); }
        catch { setFeedback("Copie impossible. Sélectionnez la référence pour la copier."); }
      }}>Copier la référence</button>
      <p role="status">{{ sending: "Rapport en cours d’envoi.", sent: "Rapport transmis.",
        failed: "Rapport non transmis.", retrying: "Nouvelle tentative en cours." }[snapshot.state]}</p>
      {snapshot.state === "failed" && <button className="quiet" onClick={() => {
        if (!report.retry()) setFeedback("Le rapport a expiré ou la file est pleine.");
      }}>Renvoyer le rapport</button>}
    </div>}
    <div className="button-row">
      {onRetry && <button className="primary" onClick={onRetry}>Réessayer</button>}
      {onHome && <button onClick={onHome}>Revenir au catalogue</button>}
    </div>
    <p className="feedback" role="status">{feedback}</p>
  </section>;
}

const emptySubscribe = () => () => {};
const emptySnapshot = () => null;
