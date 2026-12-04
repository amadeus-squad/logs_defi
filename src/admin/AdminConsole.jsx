import {
  AdminFilters,
  AdminLogin,
  EmptyState,
  ErrorDetail,
  HourChart,
  Kpi,
  LevelPill,
} from "./shared";
import { useAdminData } from "./useAdminData";

export default function AdminConsole() {
  const data = useAdminData();

  return (
    <div className="av-page d5">
      <header className="d5-head">
        <div>
          <p className="av-kicker">Catalogue d'incidents</p>
          <h1>Erreurs par type</h1>
          <p className="av-muted">
            Chaque carte regroupe les occurrences identiques.
          </p>
        </div>
        <AdminLogin data={data} />
      </header>

      {data.logs.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <div className="d5-stats">
            <Kpi label="Occurrences" value={data.stats.total} />
            <Kpi label="Types" value={data.stats.groups} />
            <Kpi label="Critiques" value={data.stats.critical} tone="danger" />
            <Kpi label="Composants" value={data.stats.components} />
          </div>

          <AdminFilters data={data} />

          <section className="d5-chart">
            <HourChart data={data} />
          </section>

          <section className="d5-grid">
            {data.groups.map((g) => (
              <article
                key={g.id}
                className={`d5-card ${g.level.toLowerCase()}`}
                role="button"
                tabIndex={0}
                onClick={() => data.setSelected(g)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") data.setSelected(g);
                }}
              >
                <div className="d5-card-top">
                  <LevelPill level={g.level} />
                  <span className="d5-count">{g.count}</span>
                </div>
                <h3>{g.component}</h3>
                <p>{g.message}</p>
                <div className="d5-card-foot">
                  <span>{data.heure(g.last)}</span>
                  <span>Voir le détail →</span>
                </div>
              </article>
            ))}
          </section>

          {data.selected && (
            <div className="d5-modal-bg" onClick={() => data.setSelected(null)}>
              <div className="d5-modal" onClick={(e) => e.stopPropagation()}>
                <button className="d5-close" onClick={() => data.setSelected(null)}>
                  ×
                </button>
                <ErrorDetail data={data} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
