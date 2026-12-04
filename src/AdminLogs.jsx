import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, ArrowUpRight, Bell, CircleAlert, LayoutGrid, LogOut, Menu, RefreshCw, Search, Settings2, X } from "lucide-react";
import { m } from "motion/react";
import { api, csv, download } from "./adminApi";
import IncidentDetail from "./IncidentDetail";
import Overview, { Empty, EventTable, IncidentTable } from "./Overview";
import { Badge, Brand, ThemeControl, date, preference, readPreference, severity, sources, statuses, useEntrance } from "./ui";
import { EXPORT_BATCH, FULL_EXPORT_LIMIT } from "../lib/telemetry.js";

const pages = { overview: "Vue d’ensemble", incidents: "Incidents", events: "Événements", alerts: "Alertes", settings: "Paramètres" };
const icons = { overview: LayoutGrid, incidents: CircleAlert, events: Activity, alerts: Bell, settings: Settings2 };
const ranges = { 0: "Toute la rétention", 1: "Dernière heure", 24: "Dernières 24 heures", 168: "Derniers 7 jours" };
const blankFilters = { level: "", component: "", source: "", status: "", start: "", end: "", sort: "recent" };
const perPage = 20;
const intervalOptions = [5, 10, 15, 30, 60];
const latest = (a, b) => b.timestamp.localeCompare(a.timestamp);
const match = (event, search) => {
  if (!search) return true;
  if (search.startsWith("err-")) return event.reference.toLowerCase() === search;
  return [event.id, event.reference, event.traceId, event.incidentId, event.component, event.message,
    event.route, event.httpStatus, event.fingerprint, event.metadata.endpoint]
    .some((field) => String(field ?? "").toLowerCase().includes(search));
};

export default function AdminLogs() {
  const entrance = useEntrance();
  const initialReference = useMemo(() => new URLSearchParams(location.search).get("reference")?.slice(0, 200) || "", []);
  const [auth, setAuth] = useState("checking");
  const [authError, setAuthError] = useState("");
  const [key, setKey] = useState("");
  const [signing, setSigning] = useState(false);
  const [page, setPage] = useState(initialReference ? "events" : "overview");
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(initialReference);
  const [hours, setHours] = useState(initialReference ? "0" : "24");
  const [live, setLive] = useState(() => readPreference("live", "true") === "true");
  const [interval, setIntervalSeconds] = useState(() => {
    const value = Number(readPreference("interval", "5"));
    return intervalOptions.includes(value) ? value : 5;
  });
  const [filters, setFilters] = useState(blankFilters);
  const [offset, setOffset] = useState(0);
  const [selection, setSelection] = useState(null);
  const [data, setData] = useState(null);
  const [updated, setUpdated] = useState(null);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(() => navigator.onLine);
  const [loading, setLoading] = useState(false);
  const [incoming, setIncoming] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [exporting, setExporting] = useState(false);
  const [revision, setRevision] = useState(0);
  const inFlight = useRef(null);
  const exportRequest = useRef(null);
  const seen = useRef(null);
  const lastSnapshot = useRef("");
  const queued = useRef(false);

  const expire = useCallback(() => {
    inFlight.current?.abort();
    exportRequest.current?.abort();
    inFlight.current = null;
    queued.current = false;
    setAuth("login");
    setAuthError("Votre session a expiré. Reconnectez-vous.");
    setSelection(null);
    setData(null);
    setUpdated(null);
    setIncoming(0);
    setLoading(false);
    setError("");
    seen.current = null;
    lastSnapshot.current = "";
  }, []);

  const checkSession = useCallback(async (signal) => {
    setAuth("checking");
    try {
      await api("/api/auth/session", { signal });
      setAuth("ready");
      setAuthError("");
    } catch (failure) {
      if (failure.name === "AbortError") return;
      setAuth(failure.status === 401 ? "login" : "offline");
      setAuthError(failure.status === 401 ? "" : failure.message);
    }
  }, []);

  useEffect(() => {
    // Remove credentials written by the original demo.
    try { sessionStorage.removeItem("adminKey"); } catch { /* Storage may be disabled. */ }
    const controller = new AbortController();
    checkSession(controller.signal);
    return () => controller.abort();
  }, [checkSession]);

  useEffect(() => () => exportRequest.current?.abort(), []);

  const refresh = useCallback(async (forceDetail = false) => {
    if (inFlight.current) {
      if (forceDetail) queued.current = true;
      return;
    }
    const controller = new AbortController();
    inFlight.current = controller;
    setLoading(true);
    try {
      const result = await api("/api/incidents", { signal: controller.signal });
      if (!Array.isArray(result.events) || !Array.isArray(result.incidents) ||
          !Array.isArray(result.alerts) || !result.config) throw new Error("Réponse inattendue de l’API.");
      const ids = new Set(result.events.map((event) => event.id));
      const count = seen.current ? result.events.filter((event) => !seen.current.has(event.id)).length : 0;
      if (count) setIncoming((value) => value + count);
      seen.current = ids;
      const signature = `${result.events[0]?.id || ""}:${result.events.length}:` +
        result.incidents.map((incident) => incident.updatedAt || "").join(",");
      if (forceDetail || signature !== lastSnapshot.current) setRevision((value) => value + 1);
      lastSnapshot.current = signature;
      setData(result);
      setUpdated(Date.now());
      setError("");
    } catch (failure) {
      if (failure.name === "AbortError") return;
      if (failure.status === 401) expire();
      else setError(failure.message);
    } finally {
      if (inFlight.current === controller) {
        inFlight.current = null;
        setLoading(false);
        if (queued.current && !controller.signal.aborted) {
          queued.current = false;
          void refresh(true);
        }
      }
    }
  }, [expire]);

  useEffect(() => {
    if (auth !== "ready") return;
    refresh();
    return () => {
      inFlight.current?.abort();
      inFlight.current = null;
      queued.current = false;
    };
  }, [auth, refresh]);

  useEffect(() => {
    if (auth !== "ready" || !live) return;
    const poll = () => { if (!document.hidden) refresh(); };
    const timer = window.setInterval(poll, interval * 1000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [auth, interval, live, refresh]);

  useEffect(() => {
    const updateNetwork = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine && auth === "ready" && live && !document.hidden) refresh();
    };
    window.addEventListener("online", updateNetwork);
    window.addEventListener("offline", updateNetwork);
    return () => {
      window.removeEventListener("online", updateNetwork);
      window.removeEventListener("offline", updateNetwork);
    };
  }, [auth, live, refresh]);

  async function signIn(event) {
    event.preventDefault();
    if (signing || !key) return;
    setSigning(true);
    setAuthError("");
    try {
      await api("/api/auth/login", { method: "POST", body: { key } });
      setAuth("ready");
    } catch (failure) {
      setAuthError(failure.message);
    } finally {
      setKey("");
      setSigning(false);
    }
  }

  async function signOut() {
    if (signing) return;
    setSigning(true);
    try {
      await api("/api/auth/logout", { method: "POST" });
      expire();
      setAuthError("");
    } catch (failure) {
      setFeedback(failure.message);
    } finally {
      setSigning(false);
    }
  }

  const changePage = (next) => {
    setPage(next);
    setOffset(0);
    setFeedback("");
    setMenu(false);
    if (next === "events") setIncoming(0);
  };
  const changeFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
    setOffset(0);
  };
  const clear = () => { setFilters(blankFilters); setSearch(""); setHours("0"); setOffset(0); };
  const open = (id, eventId) => setSelection({ id, eventId });
  const changeLive = (value) => { setLive(value); preference("live", String(value)); };
  const changeInterval = (value) => { setIntervalSeconds(value); preference("interval", String(value)); };
  const query = search.trim().toLowerCase();
  const now = updated || Date.now();

  const { recent, previous, overview, filtered, groups, components } = useMemo(() => {
    const events = [...(data?.events || [])].sort(latest);
    const known = new Map((data?.incidents || []).map((item) => [item.id, item]));
    const windowSize = Number(hours) * 3600_000;
    const since = windowSize ? now - windowSize : 0;
    const exact = query.startsWith("err-");
    const recent = events.filter((event) => Date.parse(event.timestamp) >= since && Date.parse(event.timestamp) <= now);
    const previous = windowSize && events.some((event) => Date.parse(event.timestamp) <= since - windowSize) ?
      events.filter((event) => Date.parse(event.timestamp) >= since - windowSize && Date.parse(event.timestamp) < since) : [];
    const start = filters.start ? Date.parse(filters.start) : 0;
    const end = filters.end ? Date.parse(filters.end) + 86_400_000 : Infinity;
    const filtered = (exact ? events : recent).filter((event) => match(event, query) &&
      (exact || ((!filters.level || filters.level === event.level) &&
        (!filters.component || filters.component === event.component) &&
        (!filters.source || filters.source === event.source) &&
        (!filters.status || filters.status === known.get(event.incidentId)?.status) &&
        Date.parse(event.timestamp) >= start && Date.parse(event.timestamp) < end)));
    const group = (input) => {
      const result = new Map();
      for (const event of input) {
        const incident = known.get(event.incidentId);
        if (!incident) continue;
        if (!result.has(incident.id)) result.set(incident.id, { ...incident, visibleCount: 0, matchedEventId: event.id });
        result.get(incident.id).visibleCount++;
      }
      return [...result.values()];
    };
    const groups = group(filtered);
    if (filters.sort === "severity") {
      const levels = Object.keys(severity);
      groups.sort((a, b) => levels.indexOf(b.severity) - levels.indexOf(a.severity));
      filtered.sort((a, b) => levels.indexOf(b.level) - levels.indexOf(a.level));
    }
    if (filters.sort === "oldest") { groups.reverse(); filtered.reverse(); }
    return { recent, previous, overview: group(recent), filtered, groups,
      components: [...new Set(events.map((event) => event.component))].sort((a, b) => a.localeCompare(b, "fr")) };
  }, [data, filters, hours, now, query]);

  async function exportEvents(format) {
    if (exportRequest.current) return;
    if (format === "full" && filtered.length > FULL_EXPORT_LIMIT) {
      setFeedback(`Affinez les filtres pour exporter au plus ${FULL_EXPORT_LIMIT} rapports complets.`);
      return;
    }
    const controller = new AbortController();
    try {
      let events = filtered;
      if (format === "full") {
        exportRequest.current = controller;
        setExporting(true);
        setFeedback("Préparation des rapports complets…");
        const ids = [...new Set(filtered.map((event) => event.id))];
        events = [];
        for (let offset = 0; offset < ids.length; offset += EXPORT_BATCH) {
          const result = await api("/api/logs", {
            method: "POST", body: { ids: ids.slice(offset, offset + EXPORT_BATCH) }, signal: controller.signal,
          });
          if (!Array.isArray(result.events)) throw new Error("Réponse inattendue de l’API.");
          events.push(...result.events);
        }
      }
      const suffix = format === "full" ? "rapports" : "evenements";
      const name = `sentinelle-${suffix}-${new Date().toISOString().slice(0, 10)}.${format === "csv" ? "csv" : "json"}`;
      download(name, format === "csv" ? csv(events) : JSON.stringify(events, null, 2),
        format === "csv" ? "text/csv" : "application/json");
      setFeedback("Téléchargement lancé.");
    } catch (failure) {
      if (failure.status === 401) expire();
      else if (failure.name !== "AbortError") setFeedback(failure.message || "Impossible de préparer l’export.");
    } finally {
      if (exportRequest.current === controller) {
        exportRequest.current = null;
        setExporting(false);
      }
    }
  }

  if (auth !== "ready") return <main className="login">
    <a href="/" className="brand-link"><Brand/></a>
    <m.section {...entrance} className="workspace"><h1>Console d’administration</h1>
      {auth === "checking" && <div className="skeleton" role="status">Vérification de la session…</div>}
      {authError && <p className="error-note" role="alert">{authError}</p>}
      {auth === "offline" && <button onClick={() => checkSession()}>Réessayer</button>}
      {auth === "login" && <form onSubmit={signIn}>
        <label>Clé d’administration<input type="password" name="password" autoComplete="current-password" required
          value={key} maxLength={500} onChange={(event) => setKey(event.target.value)}/></label>
        <button className="primary" disabled={signing}>{signing ? "Connexion…" : "Se connecter"}</button>
      </form>}
      <a href="/">Revenir à la boutique</a>
    </m.section>
    <ThemeControl/>
  </main>;

  const list = page === "events" ? filtered : groups;
  const position = Math.min(offset, Math.max(0, Math.ceil(list.length / perPage) - 1));
  const visible = list.slice(position * perPage, (position + 1) * perPage);
  return <div className="console">
    <header className="mobile-nav"><Brand/><button aria-expanded={menu} aria-controls="sidebar" onClick={() => setMenu(!menu)}>
      {menu ? <X size={17} aria-hidden="true"/> : <Menu size={17} aria-hidden="true"/>}
      {menu ? "Fermer le menu" : "Menu"}</button></header>
    <aside id="sidebar" className={`sidebar ${menu ? "is-open" : ""}`}>
      <a href="/admin" className="brand-link"><Brand/></a>
      <nav aria-label="Console">{Object.entries(pages).map(([value, label]) => {
        const Icon = icons[value];
        return <button key={value} aria-current={page === value ? "page" : undefined} onClick={() => changePage(value)}>
          <Icon aria-hidden="true"/><span>{label}</span>{value === "events" && incoming > 0 && <span className="count" aria-hidden="true">{incoming}</span>}
        </button>;
      })}</nav>
      <div className="sidebar-footer"><ThemeControl/><a href="/">Boutique de démonstration <ArrowUpRight aria-hidden="true" size={16}/></a>
        <button disabled={signing} onClick={signOut}><LogOut aria-hidden="true" size={16}/>Se déconnecter</button></div>
    </aside>
    <main className="console-main">
      <header className="console-header">
        <div className="section-heading"><h1>{pages[page]}</h1><div className="connection" role="status">
          <i className={error || !online ? "offline" : updated && live ? "online" : ""}/>
          {!online ? "Navigateur hors ligne" : error ? "Données indisponibles" : !updated ? "Connexion en cours" :
            live ? "Stockage disponible au dernier relevé" : "Surveillance en pause"}
        </div></div>
        <div className="admin-tools">
          <form role="search" onSubmit={(event) => { event.preventDefault(); changePage("events"); }}>
            <label htmlFor="global-search" className="sr-only">Recherche globale</label>
            <Search className="search-mark" aria-hidden="true" size={17}/>
            <input id="global-search" maxLength={200} value={search} placeholder="Référence, trace, composant…"
              onChange={(event) => { setSearch(event.target.value); setOffset(0); if (!["events", "incidents"].includes(page)) changePage("events"); }}/>
          </form>
          <select aria-label="Période" value={hours} onChange={(event) => { setHours(event.target.value); setOffset(0); }}>
            {Object.entries(ranges).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          <button disabled={loading} onClick={() => refresh(true)}><RefreshCw size={16} aria-hidden="true"/>{loading ? "Actualisation…" : "Actualiser"}</button>
          <label className="switch"><input type="checkbox" role="switch" checked={live}
            onChange={(event) => changeLive(event.target.checked)}/> Surveillance en direct</label>
        </div>
        <p className="muted freshness">Dernière actualisation {updated ? `${date(updated)} UTC` : "en attente"}
          {incoming > 0 && <> · <button className="text-button new-events" onClick={() => { changePage("events"); clear(); }}>
            {incoming === 1 ? "1 nouvel événement" : `${incoming} nouveaux événements`}</button></>}</p>
      </header>
      <div className="console-content">
        {error && <div className="error-note" role="alert">{error} {data && "Le dernier instantané reste affiché."}</div>}
        {feedback && <p className="toast" role="status">{feedback}</p>}
        {!data && !error && <div className="skeleton" role="status">Chargement de l’observatoire…</div>}
        {data && <m.div key={page} {...entrance} className="console-view">
        {data && page === "overview" && <Overview events={recent} incidents={overview} previous={previous}
          hours={Number(hours)} now={now} open={open}/>}
        {data && ["incidents", "events"].includes(page) && <section className="workspace explorer">
          <Filters filters={filters} components={components} change={changeFilter} clear={clear}/>
          {query.startsWith("err-") && <p className="muted">Recherche exacte de la référence sur toute la rétention.</p>}
          <div className="section-heading"><h2>{list.length} {page === "events" ? "événement(s)" : "incident(s)"}</h2>
            <div className="button-row"><button disabled={!filtered.length || exporting} onClick={() => exportEvents("csv")}>Exporter CSV</button>
              <button disabled={!filtered.length || exporting} onClick={() => exportEvents("json")}>Exporter JSON</button>
              <button disabled={!filtered.length || exporting} onClick={() => exportEvents("full")}>Exporter les rapports complets</button></div></div>
          {visible.length ? page === "events" ? <EventTable events={visible} open={open}/> : <IncidentTable incidents={visible} open={open}/> :
            <Empty filtered={Boolean(data.events.length)}/>}
          {list.length > perPage && <nav className="pagination" aria-label="Pagination">
            <button disabled={!position} onClick={() => setOffset(position - 1)}>Précédent</button>
            <span>Page {position + 1} sur {Math.ceil(list.length / perPage)}</span>
            <button disabled={(position + 1) * perPage >= list.length} onClick={() => setOffset(position + 1)}>Suivant</button></nav>}
        </section>}
        {data && page === "alerts" && <section className="workspace"><h2>Livraisons Discord</h2>
          <p>{data.config.discord ? "Intégration configurée. Les tentatives récentes sont affichées ci-dessous." :
            "Discord est facultatif. Aucun webhook n’est configuré pour ce déploiement."}</p>
          {data.alerts.length ? <div className="table-scroll"><table><thead><tr>
            <th>Événement</th><th>Gravité</th><th>Composant</th><th>Déclencheur</th><th>Livraison</th><th>Horodatage (UTC)</th>
          </tr></thead><tbody>{data.alerts.map((alert) => <tr key={alert.reference}>
            <td><button className="text-button mono" onClick={() => open(alert.incidentId,
              data.events.find((event) => event.reference === alert.reference)?.id)}>{alert.reference}</button></td>
            <td><Badge value={alert.level}/></td><td>{alert.component}</td><td>{alert.priority}</td>
            <td>{alert.status === "sent" ? "Transmise" : "Échec"}</td><td>{date(alert.timestamp)}</td>
          </tr>)}</tbody></table></div> : <p>Aucune tentative de livraison enregistrée.</p>}
        </section>}
        {data && page === "settings" && <section className="workspace settings"><h2>Préférences de cette interface</h2>
          <ThemeControl key={page}/><label className="switch"><input type="checkbox" role="switch" checked={live}
            onChange={(event) => changeLive(event.target.checked)}/> Surveillance en direct</label>
          <label>Intervalle de surveillance<select value={interval} onChange={(event) => changeInterval(Number(event.target.value))}>
            {intervalOptions.map((value) => <option key={value} value={value}>{value} secondes</option>)}</select></label>
          <h2>Configuration du déploiement</h2><dl className="facts">
            <dt>Version</dt><dd>{data.config.version}</dd><dt>Environnement</dt><dd>{{ production: "Production", preview: "Aperçu", development: "Développement" }[data.config.environment] || data.config.environment}</dd>
            <dt>Rétention</dt><dd>{data.config.retention.toLocaleString("fr-FR")} événements récents au maximum</dd>
            <dt>Discord</dt><dd>{data.config.discord ? "Configuré" : "Non configuré"}</dd>
            <dt>Simulation HTTP 500</dt><dd>{data.config.serverDemo ? "Activée sur le serveur" : "Désactivée sur le serveur"}</dd></dl>
          <h2>Session</h2><button disabled={signing} onClick={signOut}>Fermer la session</button></section>}
        </m.div>}
      </div>
    </main>
    {selection && <IncidentDetail key={`${selection.id}:${selection.eventId || ""}`} selection={selection} revision={revision}
      onClose={() => setSelection(null)} onExpired={expire} onChange={() => refresh(true)}/>}
  </div>;
}

function Filters({ filters, components, change, clear }) {
  return <div className="filters">
    <Filter label="Gravité" options={severity} name="level" {...{ filters, change }}/>
    <Filter label="Composant" options={Object.fromEntries(components.map((item) => [item, item]))} name="component" {...{ filters, change }}/>
    <Filter label="Source" options={sources} name="source" {...{ filters, change }}/>
    <Filter label="Statut" options={statuses} name="status" {...{ filters, change }}/>
    <Filter label="Trier par" options={{ recent: "Le plus récent", oldest: "Le plus ancien", severity: "Gravité" }} name="sort" {...{ filters, change }}/>
    <label>Du (UTC)<input type="date" value={filters.start} max={filters.end || undefined} onChange={(event) => change("start", event.target.value)}/></label>
    <label>Au (UTC)<input type="date" value={filters.end} min={filters.start || undefined} onChange={(event) => change("end", event.target.value)}/></label>
    <button onClick={clear}>Effacer les filtres</button>
  </div>;
}

function Filter({ label, options, filters, change, name }) {
  return <label>{label}<select aria-label={label} value={filters[name]} onChange={(event) => change(name, event.target.value)}>
    {name !== "sort" && <option value="">Tout</option>}
    {Object.entries(options).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
  </select></label>;
}
