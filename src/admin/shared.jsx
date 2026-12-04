import { CAUSES, PERIODES } from "./useAdminData";

export function AdminLogin({ data }) {
  return (
    <div className="av-login">
      <button onClick={data.load}>Actualiser</button>
      <button className="ghost" onClick={data.loadDemo}>
        Données de démo
      </button>
      {data.logs.length > 0 && (
        <button className="ghost" onClick={data.clear}>
          Vider
        </button>
      )}
      {data.msg && <span className="av-msg">{data.msg}</span>}
    </div>
  );
}

export function AdminFilters({ data }) {
  return (
    <div className="av-filters">
      <input
        placeholder="Rechercher ou saisir ERR-xxxxxx"
        value={data.q}
        onChange={(e) => data.setQ(e.target.value)}
      />
      <select
        value={data.periode}
        onChange={(e) => data.setPeriode(e.target.value)}
      >
        {PERIODES.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <select
        value={data.level}
        onChange={(e) => data.setLevel(e.target.value)}
      >
        <option value="">Tous les niveaux</option>
        <option>WARNING</option>
        <option>ERROR</option>
        <option>CRITICAL</option>
      </select>
      <select
        value={data.component}
        onChange={(e) => data.setComponent(e.target.value)}
      >
        <option value="">Tous les composants</option>
        {data.components.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    </div>
  );
}

export function LevelPill({ level }) {
  return <span className={`av-level ${level}`}>{level}</span>;
}

export function HourChart({ data, className = "" }) {
  return (
    <div className={`av-chart ${className}`.trim()}>
      {data.parHeure.map(([h, n]) => (
        <div key={h} className="av-chart-col" title={`${h}h : ${n}`}>
          <div
            className="av-chart-bar"
            style={{ height: `${Math.max(4, (n / data.max) * 100)}%` }}
          />
          <small>{h.slice(11)}h</small>
        </div>
      ))}
    </div>
  );
}

export function LevelBreakdown({ data }) {
  const total = data.stats.total || 1;
  return (
    <div className="av-levels">
      {["WARNING", "ERROR", "CRITICAL"].map((level) => (
        <div key={level} className="av-level-row">
          <LevelPill level={level} />
          <div className="av-level-track">
            <div
              className={`av-level-fill ${level}`}
              style={{
                width: `${(data.stats.levels[level] / total) * 100}%`,
              }}
            />
          </div>
          <b>{data.stats.levels[level]}</b>
        </div>
      ))}
    </div>
  );
}

export function TopComponents({ data }) {
  const max = Math.max(1, ...data.topComponents.map((c) => c.count));
  return (
    <div className="av-tops">
      {data.topComponents.map((c) => (
        <div key={c.name} className="av-top-row">
          <span>{c.name}</span>
          <div className="av-top-track">
            <div
              className="av-top-fill"
              style={{ width: `${(c.count / max) * 100}%` }}
            />
          </div>
          <b>{c.count}</b>
        </div>
      ))}
    </div>
  );
}

export function Kpi({ label, value, hint, tone = "" }) {
  return (
    <article className={`av-kpi ${tone}`.trim()}>
      <span className="av-kpi-label">{label}</span>
      <strong className="av-kpi-value">{value}</strong>
      {hint && <span className="av-kpi-hint">{hint}</span>}
    </article>
  );
}

export function EmptyState() {
  return (
    <section className="av-empty">
      <h2>Aucun log enregistré</h2>
      <p>
        Provoquez une erreur dans l'application pour l'enregistrer localement
        (localStorage), ou cliquez sur « Données de démo » pour prévisualiser
        le dashboard avec 72 erreurs fictives.
      </p>
    </section>
  );
}

export function ErrorDetail({ data, title = "Détail de l'erreur" }) {
  const selected = data.selected;
  if (!selected) {
    return (
      <section className="av-detail av-detail-empty">
        <h3>{title}</h3>
        <p className="av-muted">
          Sélectionnez une erreur dans la liste pour afficher son détail, ses
          références et la stack.
        </p>
      </section>
    );
  }

  const entry = selected.items?.[0] || selected;
  const items = selected.items || [selected];

  return (
    <section className="av-detail">
      <h3>
        {title} : <span>{selected.component}</span>
      </h3>
      <p>
        <b>Cause probable :</b>{" "}
        {CAUSES[selected.component] ||
          "Non documentée : transmettre à l'équipe de développement."}
      </p>
      <p>
        <b>Références :</b>{" "}
        {items
          .slice(0, 10)
          .map((i) => `ERR-${i.id}`)
          .join(", ")}
      </p>
      <pre>{JSON.stringify(entry, null, 2)}</pre>
      <button
        onClick={() => {
          const report = JSON.stringify(entry, null, 2);
          if (navigator.clipboard) {
            navigator.clipboard.writeText(report).catch(() => {});
          }
        }}
      >
        Copier le rapport
      </button>
    </section>
  );
}
