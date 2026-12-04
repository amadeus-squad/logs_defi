import { useRef, useState } from "react";
import { Activity as ActivityIcon, CircleAlert, CircleCheck, Layers, Radio, RotateCcw } from "lucide-react";
import { Badge, date, severity, sources } from "./ui";

const levels = Object.keys(severity);
const hour = 3600_000;
const count = (items, field) => items.reduce((counts, item) => {
  counts[item[field]] = (counts[item[field]] || 0) + 1;
  return counts;
}, Object.create(null));

export function Empty({ filtered = false }) {
  return <div className="empty"><h3>{filtered ? "Aucun résultat" : "Aucun incident détecté"}</h3>
    <p>{filtered ? "Modifiez les filtres ou choisissez une période plus longue." :
      "Les événements apparaîtront ici lorsqu’une erreur sera signalée par l’application."}</p>
    {!filtered && <a href="/">Ouvrir la boutique de démonstration</a>}</div>;
}

function Activity({ events, hours, now }) {
  const [active, setActive] = useState(null);
  const buttons = useRef([]);
  const earliest = events.reduce((time, event) => Math.min(time, Date.parse(event.timestamp)), now);
  const requestedStart = Math.floor((hours ? now - Number(hours) * hour : earliest) / hour) * hour;
  const end = Math.floor(now / hour) * hour;
  // Broad historical ranges combine consecutive hourly slots in UTC.
  const span = (end - requestedStart) / hour + 1;
  const step = (span <= 169 ? 1 : Math.ceil(span / (168 * 24)) * 24) * hour;
  const start = step === hour ? requestedStart : Math.floor(requestedStart / step) * step;
  const buckets = Array.from({ length: Math.floor((end - start) / step) + 1 }, (_, index) => ({
    time: start + index * step, counts: Object.fromEntries(levels.map((level) => [level, 0])), total: 0,
  }));
  for (const event of events) {
    const index = Math.floor((Date.parse(event.timestamp) - start) / step);
    if (!buckets[index]) continue;
    buckets[index].counts[event.level]++;
    buckets[index].total++;
  }
  const maximum = Math.max(1, ...buckets.map((bucket) => bucket.total));
  const gridStep = Math.max(1, Math.ceil(maximum / 4));
  const scaleMaximum = gridStep * 4;
  const current = buckets.find((bucket) => bucket.time === active) || buckets.at(-1);
  const acrossYears = new Date(start).getUTCFullYear() !== new Date(end).getUTCFullYear();
  const format = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit",
    year: acrossYears ? "numeric" : undefined, minute: "2-digit", timeZone: "UTC" });
  return <section className="workspace activity">
    <div className="section-heading"><h2>Activité des événements</h2><span>{step / hour} h par barre · UTC</span></div>
    <div className="legend">{levels.map((level) => <Badge key={level} value={level}/>)}</div>
    <div className="chart-frame">
    <div className="chart-scale" aria-hidden="true">{[4, 3, 2, 1, 0].map((tick) => <span key={tick}>{tick * gridStep}</span>)}</div>
    <div className="chart-scroll"><div className={`chart ${buckets.length > 48 ? "dense-chart" : ""}`}
      style={{ "--columns": buckets.length }} role="group" aria-label="Histogramme des événements par gravité. Utilisez les flèches pour parcourir les périodes.">
      {buckets.map((bucket, index) => {
        const label = `${format.format(bucket.time)} UTC, ${bucket.total} événement(s). ` +
          levels.map((level) => `${severity[level]} ${bucket.counts[level]}`).join(", ");
        return <button className="chart-column" key={bucket.time} title={label} aria-label={label}
          data-active={current.time === bucket.time ? "" : undefined}
          ref={(button) => { buttons.current[index] = button; }} tabIndex={current.time === bucket.time ? 0 : -1}
          onKeyDown={(event) => {
            const target = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: buckets.length - 1 }[event.key];
            if (target === undefined) return;
            event.preventDefault();
            buttons.current[Math.max(0, Math.min(buckets.length - 1, target))]?.focus();
          }} onFocus={() => setActive(bucket.time)} onMouseEnter={() => setActive(bucket.time)} onClick={() => setActive(bucket.time)}>
          <span className="chart-stack" style={{ height: bucket.total ? `${100 * bucket.total / scaleMaximum}%` : "2px" }}>
            {levels.map((level) => <i key={level} className={level} style={{ flex: bucket.counts[level] }}/>)}
          </span>
        </button>;
      })}
    </div></div></div>
    <div className="chart-axis"><span>{format.format(buckets[0].time)}</span><span>{format.format(buckets.at(-1).time)}</span></div>
    <p className="chart-selection">{format.format(current.time)} UTC · {levels.map((level) =>
      `${severity[level]} ${current.counts[level]}`).join("  ·  ")}</p>
  </section>;
}

function Distribution({ title, entries, labels }) {
  const max = Math.max(1, ...Object.values(entries));
  return <section className="workspace distribution"><h2>{title}</h2>
    {Object.keys(entries).length > 6 && <p className="muted">Six catégories les plus fréquentes</p>}
    {Object.keys(entries).length ? Object.entries(entries).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, value]) =>
      <div key={name}><span>{labels?.[name] || name}</span><strong>{value}</strong><progress
        className={levels.includes(name) ? name : undefined} max={max} value={value}
        aria-label={`${labels?.[name] || name}, ${value} événement(s)`}/></div>) : <p>Aucun événement.</p>}
  </section>;
}

export function IncidentTable({ incidents, open }) {
  return <div className="table-scroll" tabIndex={0} role="region" aria-label="Tableau des incidents"><table><thead><tr>
    <th>Incident</th><th>Gravité</th><th>Statut</th><th>Composant</th><th>Occurrences</th><th>Première (UTC)</th><th>Dernière (UTC)</th><th>Source</th>
  </tr></thead><tbody>{incidents.map((item) => <tr key={item.id}>
    <td><button className="text-button" onClick={() => open(item.id, item.matchedEventId)}>{item.title}</button></td>
    <td><Badge value={item.severity}/></td><td><Badge value={item.status}/></td><td>{item.component}</td>
    <td>{item.visibleCount ?? item.occurrenceCount}</td><td>{date(item.firstSeen)}</td>
    <td>{date(item.lastSeen)}</td><td className="source-cell">{sources[item.source]}</td>
  </tr>)}</tbody></table></div>;
}

export function EventTable({ events, open }) {
  return <div className="table-scroll" tabIndex={0} role="region" aria-label="Tableau des événements"><table><thead><tr>
    <th>Référence</th><th>Événement</th><th>Gravité</th><th>Source</th><th>Composant</th><th>Horodatage (UTC)</th>
  </tr></thead><tbody>{events.map((event) => <tr key={event.id}>
    <td><button className="text-button mono" onClick={() => open(event.incidentId, event.id)}>{event.reference}</button></td>
    <td>{event.message}</td><td><Badge value={event.level}/></td><td>{sources[event.source]}</td><td>{event.component}</td>
    <td>{date(event.timestamp)}</td>
  </tr>)}</tbody></table></div>;
}

export default function Overview({ events, incidents, previous, hours, now, open }) {
  const totals = count(events, "level");
  const states = count(incidents, "status");
  const previousCritical = previous.filter((event) => event.level === "CRITICAL").length;
  const metrics = [
    ["Total des événements", events.length, ActivityIcon, "metric-default", previous.length],
    ["Erreurs critiques", totals.CRITICAL || 0, CircleAlert, "metric-critical", previousCritical],
    ["Incidents uniques", incidents.length, Layers, "metric-default"],
    ["Incidents ouverts", (states.OPEN || 0) + (states.INVESTIGATING || 0) + (states.REOPENED || 0), Radio, "metric-open"],
    ["Incidents résolus", states.RESOLVED || 0, CircleCheck, "metric-good"],
    ["Incidents réouverts", states.REOPENED || 0, RotateCcw, "metric-open"],
  ];
  return <>
    <div className="metrics">{metrics.map(([label, value, Icon, tone, baseline]) => <section key={label} className={tone}>
      <div className="metric-header"><span>{label}</span><Icon size={17} aria-hidden="true"/></div><strong>{value.toLocaleString("fr-FR")}</strong>
      {baseline >= 5 && <small>{((value - baseline) / baseline).toLocaleString("fr-FR", {
        style: "percent", maximumFractionDigits: 0, signDisplay: "exceptZero",
      })} sur la période précédente</small>}
    </section>)}</div>
    <div className="overview-activity">
      <Activity events={events} hours={hours} now={now}/>
      <Distribution title="Distribution par gravité" entries={totals} labels={severity}/>
    </div>
    {!events.length && <Empty/>}
    <div className="distributions">
      <Distribution title="Erreurs par composant" entries={count(events.filter((event) => ["ERROR", "CRITICAL"].includes(event.level)), "component")}/>
      <Distribution title="Répartition navigateur/serveur" entries={count(events, "source")} labels={sources}/>
    </div>
    {events.length > 0 && <>
      <section className="workspace"><h2>Incidents récents</h2><IncidentTable incidents={incidents.slice(0, 6)} open={open}/></section>
      <section className="workspace"><h2>Incidents les plus fréquents</h2><IncidentTable
        incidents={[...incidents].sort((a, b) => b.visibleCount - a.visibleCount).slice(0, 5)} open={open}/></section>
      <section className="workspace"><h2>Événements critiques récents</h2>
        {totals.CRITICAL ? <EventTable events={events.filter((event) => event.level === "CRITICAL").slice(0, 5)} open={open}/> :
          <p>Aucun événement critique sur cette période.</p>}</section>
    </>}
  </>;
}
