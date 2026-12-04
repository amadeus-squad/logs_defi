import { useState, useSyncExternalStore } from "react";
import { CircleAlert, Copy, Mountain, RotateCcw, ShieldCheck, SunMoon } from "lucide-react";
import { m, useReducedMotion } from "motion/react";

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
  const Mark = shop ? Mountain : ShieldCheck;
  return <span className="brand"><span className="brand-mark"><Mark aria-hidden="true" strokeWidth={1.8}/></span>
    <span>{shop ? "Sillage" : "Sentinelle"}<small>{shop ? "Boutique de plein air" : "Observatoire des erreurs"}</small></span></span>;
}

export function ThemeControl() {
  const theme = useSyncExternalStore(watchTheme, getTheme);
  return <label className="theme"><SunMoon size={16} aria-hidden="true"/><span>Thème</span><select aria-label="Thème" value={theme} onChange={(event) => {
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

export function useEntrance({ x = 0, y = 8, duration = 0.24 } = {}) {
  const reduced = useReducedMotion();
  return {
    initial: reduced ? false : { opacity: 0, x, y },
    animate: { opacity: 1, x: 0, y: 0 },
    transition: { duration: reduced ? 0 : duration, ease: [0.22, 1, 0.36, 1] },
  };
}

export function Recovery({ report, title, children, onRetry, onHome }) {
  const [feedback, setFeedback] = useState("");
  const entrance = useEntrance();
  const snapshot = useSyncExternalStore(report?.subscribe || emptySubscribe, report?.getSnapshot || emptySnapshot);
  return <m.section {...entrance} className="recovery" aria-label={title}>
    <h3 role="alert"><CircleAlert aria-hidden="true" size={19}/>{title}</h3><p>{children}</p>
    {snapshot && <div className="report-status">
      <span>{snapshot.state === "sent" ? "Référence" : "Référence provisoire"} <code>{snapshot.reference}</code></span>
      <button className="quiet" disabled={snapshot.state !== "sent"} onClick={async () => {
        try { await navigator.clipboard.writeText(report.getSnapshot().reference); setFeedback("Référence copiée."); }
        catch { setFeedback("Copie impossible. Sélectionnez la référence pour la copier."); }
      }}><Copy aria-hidden="true" size={15}/>Copier la référence</button>
      <p role="status">{{ sending: "Rapport en cours d’envoi.", sent: "Rapport transmis.",
        failed: "Rapport non transmis.", retrying: "Nouvelle tentative en cours." }[snapshot.state]}</p>
      {snapshot.state === "failed" && <button className="quiet" onClick={() => {
        if (!report.retry()) setFeedback("Le rapport a expiré ou la file est pleine.");
      }}>Renvoyer le rapport</button>}
    </div>}
    <div className="button-row">
      {onRetry && <button className="primary" onClick={onRetry}><RotateCcw aria-hidden="true" size={15}/>Réessayer</button>}
      {onHome && <button onClick={onHome}>Revenir au catalogue</button>}
    </div>
    <p className="feedback" role="status">{feedback}</p>
  </m.section>;
}

const emptySubscribe = () => () => {};
const emptySnapshot = () => null;
