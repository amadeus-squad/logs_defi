import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { m } from "motion/react";
import { api, download } from "./adminApi";
import { diagnose } from "./diagnostics";
import { Badge, date, sources, statuses, useEntrance } from "./ui";

const tabs = ["Résumé", "Chronologie", "Stack trace", "Requêtes", "Occurrences", "Diagnostic", "Données JSON", "Historique"];

export default function IncidentDetail({ selection, revision, onClose, onExpired, onChange }) {
  const entrance = useEntrance({ x: 24, y: 0 });
  const [data, setData] = useState(null);
  const [eventId, setEventId] = useState(selection.eventId);
  const [tab, setTab] = useState("Résumé");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingStep, setPendingStep] = useState(null);
  const dialog = useRef(null);
  const request = useRef(null);
  const url = "/api/incident?id=" + encodeURIComponent(selection.id);

  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const occurrenceUrl = eventId ? `${url}&event=${encodeURIComponent(eventId)}` : url;
    api(occurrenceUrl, { signal: controller.signal }).then((result) => {
      if (!result.incident || !Array.isArray(result.occurrences) || !Array.isArray(result.traces)) {
        throw new Error("Réponse inattendue de l’API.");
      }
      setData(result);
      setError("");
    }).catch((failure) => {
      if (failure.name === "AbortError") return;
      if (failure.status === 401) onExpired();
      else setError(failure.message);
    });
    return () => controller.abort();
  }, [url, eventId, revision, onExpired]);

  useEffect(() => () => request.current?.abort(), []);

  async function update(body) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setFeedback("");
    if (body.step !== undefined) setPendingStep({ [body.step]: body.checked });
    try {
      await api(url, { method: "PATCH", body, signal: controller.signal });
      if (body.step !== undefined) {
        setData((current) => ({ ...current, incident: { ...current.incident,
          checklist: { ...current.incident.checklist, [body.step]: body.checked } } }));
      } else setNote("");
      setFeedback("Modification enregistrée.");
      onChange();
    } catch (failure) {
      if (failure.status === 401) onExpired();
      else if (failure.name !== "AbortError") setFeedback(failure.message);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) {
        setPendingStep(null);
        setBusy(false);
      }
    }
  }

  async function copy(value) {
    try { await navigator.clipboard.writeText(value); setFeedback("Contenu copié."); }
    catch { setFeedback("Copie impossible. Sélectionnez le contenu pour le copier."); }
  }

  function exportData(name, content) {
    try { download(name, JSON.stringify(content, null, 2)); setFeedback("Téléchargement lancé."); }
    catch { setFeedback("Impossible de préparer le téléchargement."); }
  }

  const incident = data?.incident;
  const event = data?.event;
  const missing = eventId && event?.id !== eventId;
  const trace = event?.traceId ? [...data.traces, event]
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp)) : [];
  const origin = trace.find((item) => item.source === "server" && ["ERROR", "CRITICAL"].includes(item.level));
  const diagnosis = event && diagnose(event);
  const chronological = event ? [
    ...[...event.breadcrumbs, ...(data.traceBreadcrumbs || [])].map((entry, index) => ({
      ...entry, key: `b-${index}`, label: timelineLabel[entry.category],
    })),
    ...(trace.length ? trace : [event]).map((entry) => ({
      ...entry, key: entry.id, label: entry.id === origin?.id ? "Origine possible · Serveur" :
        entry.source === "server" ? "Événement serveur" : origin ? "Conséquence possible · Navigateur" : "Événement navigateur",
    })),
  ].sort((a, b) => a.timestamp.localeCompare(b.timestamp)) : [];

  return <m.dialog {...entrance} ref={dialog} className="detail" aria-labelledby="incident-title" onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <div className="detail-top"><small className="mono">{selection.id}</small><button autoFocus onClick={onClose}><X aria-hidden="true" size={17}/>Fermer</button></div>
    <h2 id="incident-title">{incident?.title || "Détail de l’incident"}</h2>
    {error && <p className="error-note" role="alert">{error}</p>}
    {!incident && !error && <div className="skeleton" role="status">Chargement de l’incident…</div>}
    {incident && event && <>
      <div className="button-row"><Badge value={incident.severity}/><Badge value={incident.status}/>
        <span>{incident.component} · {incident.occurrenceCount} occurrence(s) suivie(s)</span></div>
      <p className="muted">Première {date(incident.firstSeen)} · Dernière {date(incident.lastSeen)} UTC</p>
      <form className="incident-form" onSubmit={(e) => { e.preventDefault(); if (note.trim()) update({ note }); }}>
        <label>Note d’investigation ou de résolution<textarea value={note} maxLength={600} onChange={(e) => setNote(e.target.value)}/></label>
        <div className="button-row">
          {incident.status !== "RESOLVED" && incident.status !== "INVESTIGATING" &&
            <button type="button" disabled={busy} onClick={() => update({ status: "INVESTIGATING", note })}>Enquêter</button>}
          {incident.status === "RESOLVED" ?
            <button type="button" disabled={busy} onClick={() => update({ status: "REOPENED", note })}>Réouvrir</button> :
            <button type="button" disabled={busy} onClick={() => update({ status: "RESOLVED", note })}>Marquer comme résolu</button>}
          <button disabled={busy || !note.trim()}>Ajouter la note</button>
          <button type="button" onClick={() => exportData(`${incident.id}.json`, data)}>Exporter l’incident</button>
        </div>
      </form>
      <p role="status" className="feedback">{feedback}</p>
      <nav className="tabs" aria-label="Rubriques de l’incident">{tabs.map((item) =>
        <button key={item} aria-current={tab === item ? "page" : undefined} onClick={() => setTab(item)}>{item}</button>)}</nav>
      <section className="detail-content" aria-label={tab}>
        <p className="muted">Occurrence sélectionnée <code>{event.reference}</code></p>
        {missing && <p role="status">L’occurrence demandée a quitté la fenêtre de rétention. La plus récente est affichée.</p>}
        {tab === "Résumé" && <><h3>{event.message}</h3><p>{diagnosis.cause}</p>
          <dl className="facts"><dt>Impact observé</dt><dd>{data.occurrences.length} événement(s) conservé(s)</dd>
            <dt>Origine possible</dt><dd>{origin ? origin.reference + " · " + origin.message : sources[event.source]}</dd>
            <dt>Résolution (UTC)</dt><dd>{date(incident.resolvedAt)}</dd><dt>Réouvertures</dt><dd>{incident.reopenCount}</dd>
            {incident.resolutionNote && <><dt>Note de résolution</dt><dd>{incident.resolutionNote}</dd></>}
          </dl></>}
        {tab === "Chronologie" && <><p className="muted">Horodatage UTC. La corrélation suggère une piste à confirmer.</p>
          <ol className="timeline">{chronological.map((item) => <li key={item.key}><time dateTime={item.timestamp}>{date(item.timestamp)}</time>
            <strong>{item.label}</strong><span>{item.message} {item.reference && <code>{item.reference}</code>}</span>
            {item.metadata?.endpoint && <code>{item.metadata.endpoint} {item.metadata.httpStatus || ""}</code>}</li>)}</ol></>}
        {tab === "Stack trace" && <>{[["Pile JavaScript", event.stack], ["Pile des composants React", event.componentStack]].map(([title, stack]) =>
          <details key={title} open={title === "Pile JavaScript"}><summary>{title}</summary>
            {stack ? <><pre>{stack}</pre><button onClick={() => copy(stack)}>Copier la pile</button></> : <p>Aucune pile disponible.</p>}</details>)}</>}
        {tab === "Requêtes" && <div className="table-scroll"><table><thead><tr>
          <th>Référence</th><th>Point d’accès</th><th>Méthode</th><th>HTTP</th><th>Durée</th><th>Identifiant de requête</th>
        </tr></thead><tbody>{(trace.length ? trace : [event]).map((entry) => <tr key={entry.id}>
          <td><code>{entry.reference}</code></td><td><code>{entry.metadata.endpoint || entry.route || "—"}</code></td>
          <td>{entry.metadata.method || "—"}</td><td><code>{entry.httpStatus || "—"}</code></td>
          <td>{entry.durationMs == null ? "—" : `${entry.durationMs} ms`}</td><td><code>{entry.requestId || "—"}</code></td>
        </tr>)}</tbody></table><p>Trace <code>{event.traceId || "Aucune trace associée"}</code></p></div>}
        {tab === "Occurrences" && <ul className="occurrences">{data.occurrences.map((entry) => <li key={entry.id}>
          <button aria-pressed={event.id === entry.id} onClick={() => setEventId(entry.id)}><code>{entry.reference}</code></button>
          <Badge value={entry.level}/><time dateTime={entry.timestamp}>{date(entry.timestamp)} UTC</time>
        </li>)}</ul>}
        {tab === "Diagnostic" && <Diagnostic diagnosis={diagnosis}
          checklist={{ ...incident.checklist, ...pendingStep }} busy={busy} update={update} />}
        {tab === "Données JSON" && <><div className="button-row">
          <button onClick={() => copy(JSON.stringify(event, null, 2))}>Copier le JSON</button>
          <button onClick={() => exportData(`${event.reference}.json`, event)}>Télécharger le JSON</button>
        </div><details open><summary>Rapport technique</summary><pre>{JSON.stringify(event, null, 2)}</pre></details></>}
        {tab === "Historique" && (incident.history.length ? <ol className="timeline">{incident.history.map((entry, index) =>
          <li key={`${entry.timestamp}-${index}`}><time dateTime={entry.timestamp}>{date(entry.timestamp)} UTC</time><strong>
            {entry.kind === "automatic" ? "Réouverture automatique" : statuses[entry.status]}</strong>
            {entry.reference && <code>{entry.reference}</code>}{entry.note && <span>{entry.note}</span>}</li>)}</ol> :
          <p>Aucun changement de statut enregistré.</p>)}
      </section>
    </>}
  </m.dialog>;
}

const timelineLabel = { navigation: "Navigation", "ui.click": "Interaction", cart: "Panier", "api.start": "Requête API",
  "api.end": "Réponse API", "api.network": "Réseau", recovery: "Récupération", operation: "Opération navigateur" };

function Diagnostic({ diagnosis, checklist, busy, update }) {
  const count = diagnosis.steps.filter((_, index) => checklist?.[index]).length;
  return <div>
    <p className="muted">Assistant automatisé à règles · {diagnosis.uncertainty}</p>
    <h3>{diagnosis.label}</h3><h4>Cause probable</h4><p>{diagnosis.cause}</p>
    <h4>Éléments observés</h4><ul>{diagnosis.evidence.map((element, index) => <li key={index}>{element}</li>)}</ul>
    <h4>Actions recommandées</h4><p>{diagnosis.fix}</p>
    <fieldset disabled={busy}><legend>Checklist d’investigation</legend>
      <label>Progression <progress value={count} max={diagnosis.steps.length}/> {count}/{diagnosis.steps.length}</label>
      {diagnosis.steps.map((step, index) => <label className="check-step" key={step}>
        <input type="checkbox" checked={Boolean(checklist?.[index])} onChange={(e) => update({ step: index, checked: e.target.checked })}/>{step}
      </label>)}</fieldset>
    <p><strong>Prochaine action</strong> {diagnosis.steps.find((_, index) => !checklist?.[index]) || diagnosis.fix}</p>
  </div>;
}
