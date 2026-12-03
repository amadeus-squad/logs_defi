import { useMemo, useState } from "react";

const CAUSES = {
  db: "Base injoignable : vérifier le service Upstash/DB et les variables d'environnement, puis redéployer.",
  api: "Appel API en échec : consulter les logs Vercel de la fonction concernée.",
  panier: "Erreur de rendu : donnée manquante (undefined). À transmettre à l'équipe de développement avec la stack.",
  promise: "Promesse non gérée : ajouter un try/catch autour de l'appel asynchrone.",
  global: "Exception JavaScript non attrapée : voir la stack et le fichier source.",
};

const PERIODES = { "1": "1 dernière heure", "24": "24 dernières heures", "0": "Tout" };

export default function AdminLogs() {
  const [key, setKey] = useState(sessionStorage.getItem("adminKey") || "");
  const [logs, setLogs] = useState([]);
  const [msg, setMsg] = useState("");
  const [level, setLevel] = useState("");
  const [component, setComponent] = useState("");
  const [q, setQ] = useState("");
  const [periode, setPeriode] = useState("24");
  const [selected, setSelected] = useState(null);

  async function load() {
    setMsg("Chargement…");
    const r = await fetch("/api/logs", { headers: { "x-admin-key": key } });
    if (!r.ok) return setMsg("Mot de passe incorrect.");
    sessionStorage.setItem("adminKey", key);
    setLogs(await r.json());
    setMsg("");
  }

  const filtered = useMemo(() => {
    const since = periode === "0" ? 0 : Date.now() - Number(periode) * 3600 * 1000;
    const needle = q.replace(/^ERR-/i, "").toLowerCase();
    return logs.filter((l) =>
      new Date(l.ts).getTime() >= since &&
      (!level || l.level === level) &&
      (!component || l.component === component) &&
      (!needle || JSON.stringify(l).toLowerCase().includes(needle))
    );
  }, [logs, level, component, q, periode]);

  const groups = useMemo(() => {
    const m = {};
    filtered.forEach((l) => {
      const k = `${l.component}|${l.message}`;
      m[k] ??= { ...l, count: 0, first: l.ts, last: l.ts, items: [] };
      m[k].count++;
      m[k].items.push(l);
      if (l.ts < m[k].first) m[k].first = l.ts;
      if (l.ts > m[k].last) m[k].last = l.ts;
    });
    return Object.values(m).sort((a, b) => b.count - a.count);
  }, [filtered]);

  const parHeure = useMemo(() => {
    const m = {};
    filtered.forEach((l) => { const h = l.ts.slice(0, 13); m[h] = (m[h] || 0) + 1; });
    return Object.entries(m).sort();
  }, [filtered]);
  const max = Math.max(1, ...parHeure.map(([, n]) => n));

  const components = [...new Set(logs.map((l) => l.component))];
  const heure = (ts) => new Date(ts).toLocaleString("fr-FR");

  return (
    <main className="admin">
      <h1>Console des erreurs</h1>

      <div className="barre">
        <input type="password" placeholder="Mot de passe admin" value={key}
               onChange={(e) => setKey(e.target.value)} />
        <button onClick={load}>{logs.length ? "Actualiser" : "Charger les logs"}</button>
        {msg && <span>{msg}</span>}
      </div>

      {logs.length > 0 && (
        <>
          <div className="barre">
            <input placeholder="Rechercher ou saisir ERR-xxxxxx" value={q} onChange={(e) => setQ(e.target.value)} />
            <select value={periode} onChange={(e) => setPeriode(e.target.value)}>
              {Object.entries(PERIODES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
            <select value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="">Tous les niveaux</option>
              <option>WARNING</option><option>ERROR</option><option>CRITICAL</option>
            </select>
            <select value={component} onChange={(e) => setComponent(e.target.value)}>
              <option value="">Tous les composants</option>
              {components.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>

          <h2>Erreurs par heure (UTC)</h2>
          <div className="graphe">
            {parHeure.map(([h, n]) => (
              <div key={h} className="col" title={`${h}h : ${n}`}>
                <div className="bar" style={{ height: `${(n / max) * 100}%` }} />
                <small>{h.slice(11)}h</small>
              </div>
            ))}
          </div>

          <h2>{groups.length} type(s) d'erreur, {filtered.length} occurrence(s)</h2>
          <div className="defile">
            <table>
              <thead>
                <tr><th>Niveau</th><th>Composant</th><th>Message</th><th>Nb</th><th>Première</th><th>Dernière</th></tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.id} onClick={() => setSelected(g)} className={selected?.id === g.id ? "actif" : ""}>
                    <td><span className={`niv ${g.level}`}>{g.level}</span></td>
                    <td>{g.component}</td><td>{g.message}</td><td>{g.count}</td>
                    <td>{heure(g.first)}</td><td>{heure(g.last)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selected && (
            <section className="detail">
              <h2>Détail : {selected.component}</h2>
              <p><b>Cause probable :</b> {CAUSES[selected.component] || "Non documentée : transmettre à l'équipe de développement."}</p>
              <p><b>Références :</b> {selected.items.slice(0, 10).map((i) => `ERR-${i.id}`).join(", ")}</p>
              <pre>{JSON.stringify(selected.items[0], null, 2)}</pre>
              <button onClick={() => navigator.clipboard.writeText(JSON.stringify(selected.items[0], null, 2))}>
                Copier le rapport pour l'équipe dev
              </button>
            </section>
          )}
        </>
      )}
    </main>
  );
}
