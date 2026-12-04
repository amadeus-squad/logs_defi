import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  Coffee,
  Download,
  FileText,
  Lock,
  RefreshCw,
  Search,
} from "lucide-react";
import { normalizeApiBase } from "./logger";
import { buildLogsPdfBlob } from "./pdf";
import {
  CartesStats,
  GrapheHeures,
  NIVEAUX,
  PERIODES,
  TiroirDetail,
  Toast,
  formatDateFr,
  useLogsDefiConfig,
} from "./ui";
import "./logs-defi.css";

export default function LogsAdmin({ apiBase, homeHref, title }) {
  const config = useLogsDefiConfig();
  const base = normalizeApiBase(apiBase ?? config.apiBase);
  const lienAccueil = homeHref ?? config.homeHref ?? "/";

  const [key, setKey] = useState(
    typeof sessionStorage !== "undefined"
      ? sessionStorage.getItem("adminKey") || ""
      : ""
  );
  const [connecte, setConnecte] = useState(false);
  const [chargement, setChargement] = useState(false);
  const [logs, setLogs] = useState([]);
  const [msg, setMsg] = useState("");
  const [secousseLogin, setSecousseLogin] = useState(0);

  const [level, setLevel] = useState("");
  const [component, setComponent] = useState("");
  const [q, setQ] = useState("");
  const [periode, setPeriode] = useState("24");
  const [selected, setSelected] = useState(null);
  const [toast, setToast] = useState(null);

  const rechercheRef = useRef(null);
  const toastTimerRef = useRef(null);

  const afficherToast = useCallback((texte) => {
    setToast({ id: Date.now(), texte });
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => clearTimeout(toastTimerRef.current);
  }, []);

  // Raccourci clavier "/" pour focaliser la recherche
  useEffect(() => {
    if (!connecte) return;
    function surTouche(e) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      rechercheRef.current?.focus();
    }
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [connecte]);

  async function chargerLogs(e) {
    if (e) e.preventDefault();
    setChargement(true);
    setMsg("");
    try {
      const r = await fetch(`${base}/logs`, {
        headers: { "x-admin-key": key },
      });
      if (!r.ok) {
        setMsg("Mot de passe incorrect.");
        setSecousseLogin((s) => s + 1);
        return;
      }
      if (typeof sessionStorage !== "undefined") {
        sessionStorage.setItem("adminKey", key);
      }
      const data = await r.json();
      setLogs(Array.isArray(data) ? data : []);
      setConnecte(true);
    } catch {
      setMsg("Impossible de joindre le serveur.");
      setSecousseLogin((s) => s + 1);
    } finally {
      setChargement(false);
    }
  }

  const filtered = useMemo(() => {
    const since =
      periode === "0" ? 0 : Date.now() - Number(periode) * 3600 * 1000;
    const needle = q.replace(/^ERR-/i, "").toLowerCase();
    return logs.filter(
      (l) =>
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
      m[k] ??= { ...l, cle: k, count: 0, first: l.ts, last: l.ts, items: [] };
      m[k].count++;
      m[k].items.push(l);
      if (l.ts < m[k].first) m[k].first = l.ts;
      if (l.ts > m[k].last) m[k].last = l.ts;
    });
    return Object.values(m).sort((a, b) => b.count - a.count);
  }, [filtered]);

  const maxCount = useMemo(
    () => Math.max(1, ...groups.map((g) => g.count)),
    [groups]
  );

  const parHeure = useMemo(() => {
    const m = {};
    filtered.forEach((l) => {
      const h = (l.ts || "").slice(0, 13);
      if (!h) return;
      m[h] = (m[h] || 0) + 1;
    });
    return Object.entries(m)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([cle, total]) => ({
        cle,
        heure: `${cle.slice(11)}h`,
        total,
      }));
  }, [filtered]);

  const critiques = useMemo(
    () => filtered.filter((l) => l.level === "CRITICAL").length,
    [filtered]
  );

  const derniereTs = useMemo(() => {
    if (!filtered.length) return null;
    return filtered.reduce(
      (max, l) => (l.ts > max ? l.ts : max),
      filtered[0].ts
    );
  }, [filtered]);

  const components = useMemo(
    () => [...new Set(logs.map((l) => l.component).filter(Boolean))],
    [logs]
  );

  function exporterJson() {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `logs-defi-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    afficherToast(`${filtered.length} logs exportés en JSON`);
  }

  function exporterPdf() {
    const periodeLabel =
      PERIODES.find((p) => p.valeur === periode)?.libelle || "Tout";
    const blob = buildLogsPdfBlob({
      logs: filtered,
      groups,
      critiques,
      periodeLabel,
      level,
      component,
      query: q,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `logs-defi-${new Date().toISOString().slice(0, 10)}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    afficherToast(`${filtered.length} logs exportés en PDF`);
  }

  function copierRapport(item) {
    navigator.clipboard
      ?.writeText(JSON.stringify(item, null, 2))
      .then(() => afficherToast("Rapport copié"))
      .catch(() => afficherToast("Copie impossible sur ce navigateur"));
  }

  return (
    <div className="logs-defi">
      <div className="page">
        <header className="entete">
          <a href={lienAccueil} className="marque">
            <span className="marque-icone" aria-hidden="true">
              <Coffee size={20} />
            </span>
            <span>
              logs<span className="marque-point">·</span>défi
            </span>
          </a>

          <a href={lienAccueil} className="btn btn-fantome btn-sm">
            <ArrowLeft size={16} aria-hidden="true" />
            Retour au comptoir
          </a>
        </header>

        <main>
          {!connecte ? (
            <div className="login-centre">
              <motion.form
                key={secousseLogin}
                className="carte-login"
                onSubmit={chargerLogs}
                initial={secousseLogin === 0 ? { opacity: 0, y: 14 } : false}
                animate={
                  secousseLogin > 0
                    ? { x: [0, -10, 10, -7, 7, -3, 0] }
                    : { opacity: 1, y: 0 }
                }
                transition={{ duration: secousseLogin > 0 ? 0.36 : 0.32 }}
              >
                <div>
                  <div className="login-badge" aria-hidden="true">
                    <Lock size={22} />
                  </div>
                  <h1 style={{ marginTop: 14, fontSize: "1.75rem" }}>
                    Accès à la console
                  </h1>
                  <p className="login-sous-titre">
                    Saisissez la clé administrateur pour consulter les journaux
                    d&apos;erreurs en temps réel.
                  </p>
                </div>

                <div className="champ-groupe">
                  <label htmlFor="admin-key" className="champ-label">
                    Mot de passe admin
                  </label>
                  <input
                    id="admin-key"
                    type="password"
                    className="champ"
                    placeholder="••••••••••••"
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                    autoFocus
                  />
                </div>

                <div aria-live="assertive">
                  {msg && (
                    <p className="champ-erreur" role="alert">
                      <AlertCircle size={16} aria-hidden="true" />
                      {msg}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn btn-espresso"
                  disabled={chargement}
                >
                  {chargement ? (
                    <>
                      <RefreshCw
                        size={16}
                        className="tourne"
                        aria-hidden="true"
                      />
                      Vérification…
                    </>
                  ) : (
                    "Ouvrir la console"
                  )}
                </button>
              </motion.form>
            </div>
          ) : (
            <div className="admin-stack">
              <div className="admin-barre-haut">
                <div>
                  <h1 className="admin-titre">
                    {title || "Console des erreurs"}
                  </h1>
                  <p className="section-sous-titre">
                    {groups.length} type{groups.length > 1 ? "s" : ""} d&apos;erreur
                    {" · "}
                    {filtered.length} occurrence{filtered.length > 1 ? "s" : ""}
                  </p>
                </div>

                <div className="entete-actions">
                  <button
                    type="button"
                    className="btn btn-fantome btn-sm"
                    onClick={chargerLogs}
                    disabled={chargement}
                  >
                    <RefreshCw
                      size={15}
                      className={chargement ? "tourne" : ""}
                      aria-hidden="true"
                    />
                    Actualiser
                  </button>
                  <button
                    type="button"
                    className="btn btn-fantome btn-sm"
                    onClick={exporterJson}
                    disabled={filtered.length === 0}
                  >
                    <Download size={15} aria-hidden="true" />
                    Exporter JSON
                  </button>
                  <button
                    type="button"
                    className="btn btn-espresso btn-sm"
                    onClick={exporterPdf}
                    disabled={filtered.length === 0}
                  >
                    <FileText size={15} aria-hidden="true" />
                    Exporter PDF
                  </button>
                </div>
              </div>

              <section className="carte toolbar" aria-label="Filtres des journaux">
                <div className="recherche-wrap">
                  <Search
                    size={16}
                    className="recherche-icone"
                    aria-hidden="true"
                  />
                  <label htmlFor="recherche-logs" className="sr-only">
                    Rechercher un message ou une référence ERR-xxxxxx
                  </label>
                  <input
                    id="recherche-logs"
                    ref={rechercheRef}
                    className="recherche-input"
                    placeholder="Rechercher ou saisir ERR-xxxxxx"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                  <span className="recherche-raccourci" aria-hidden="true">
                    /
                  </span>
                </div>

                <div className="segment" role="group" aria-label="Période">
                  {PERIODES.map((p) => {
                    const actif = periode === p.valeur;
                    return (
                      <button
                        key={p.valeur}
                        type="button"
                        className={`segment-btn ${actif ? "actif" : ""}`}
                        aria-pressed={actif}
                        onClick={() => setPeriode(p.valeur)}
                      >
                        {actif && (
                          <motion.span
                            layoutId="pilule-periode"
                            className="segment-pilule"
                            transition={{
                              type: "spring",
                              stiffness: 400,
                              damping: 30,
                            }}
                          />
                        )}
                        {p.libelle}
                      </button>
                    );
                  })}
                </div>

                <div className="chips" role="group" aria-label="Niveau de gravité">
                  <button
                    type="button"
                    className={`chip ${level === "" ? "actif" : ""}`}
                    aria-pressed={level === ""}
                    onClick={() => setLevel("")}
                  >
                    Tous
                  </button>
                  {NIVEAUX.map((niv) => {
                    const actif = level === niv;
                    return (
                      <button
                        key={niv}
                        type="button"
                        className={`chip ${actif ? `actif-${niv}` : ""}`}
                        aria-pressed={actif}
                        onClick={() => setLevel(actif ? "" : niv)}
                      >
                        {niv}
                      </button>
                    );
                  })}
                </div>

                <label htmlFor="filtre-composant" className="sr-only">
                  Composant
                </label>
                <select
                  id="filtre-composant"
                  className="select-composant"
                  value={component}
                  onChange={(e) => setComponent(e.target.value)}
                >
                  <option value="">Tous les composants</option>
                  {components.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </section>

              <CartesStats
                total={filtered.length}
                critiques={critiques}
                nbTypes={groups.length}
                derniereTs={derniereTs}
              />

              <GrapheHeures
                donnees={parHeure}
                cleFiltre={`${periode}-${level}-${component}-${q}`}
              />

              <section className="carte" aria-labelledby="titre-tableau">
                <div className="carte-titre-ligne">
                  <h2 id="titre-tableau">Journal regroupé</h2>
                  <span className="carte-sous-titre">
                    Cliquez sur une ligne pour ouvrir le détail
                  </span>
                </div>

                {groups.length === 0 ? (
                  <div className="etat-vide">
                    <Coffee size={28} aria-hidden="true" />
                    <p>
                      Aucune erreur ne correspond à vos filtres — la machine
                      tourne comme un espresso bien réglé.
                    </p>
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table className="table-logs">
                      <thead>
                        <tr>
                          <th>Niveau</th>
                          <th>Composant</th>
                          <th>Message</th>
                          <th>Nb</th>
                          <th className="col-date">Première</th>
                          <th className="col-date">Dernière</th>
                        </tr>
                      </thead>
                      <tbody>
                        <AnimatePresence initial={false}>
                          {groups.map((g, idx) => (
                            <motion.tr
                              key={g.cle}
                              layout
                              tabIndex={0}
                              className={selected?.cle === g.cle ? "actif" : ""}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{
                                duration: 0.22,
                                delay: Math.min(idx * 0.03, 0.24),
                              }}
                              onClick={() => setSelected(g)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setSelected(g);
                                }
                              }}
                            >
                              <td>
                                <span className={`badge-niv ${g.level}`}>
                                  {g.level === "CRITICAL" && (
                                    <span
                                      className="point-pulse"
                                      aria-hidden="true"
                                    />
                                  )}
                                  {g.level}
                                </span>
                              </td>
                              <td>
                                <span className="chip-composant">
                                  {g.component}
                                </span>
                              </td>
                              <td className="cell-message" title={g.message}>
                                {g.message}
                              </td>
                              <td>
                                <div className="cell-nb">
                                  <span className="nb-chiffre">{g.count}</span>
                                  <div className="jauge" aria-hidden="true">
                                    <div
                                      className="jauge-rempli"
                                      style={{
                                        width: `${Math.max(
                                          12,
                                          (g.count / maxCount) * 100
                                        )}%`,
                                      }}
                                    />
                                  </div>
                                </div>
                              </td>
                              <td className="cell-date col-date">
                                {formatDateFr(g.first)}
                              </td>
                              <td className="cell-date col-date">
                                {formatDateFr(g.last)}
                              </td>
                            </motion.tr>
                          ))}
                        </AnimatePresence>
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}
        </main>

        <TiroirDetail
          groupe={selected}
          onFermer={() => setSelected(null)}
          onCopier={copierRapport}
        />

        <Toast toast={toast} ok />
      </div>
    </div>
  );
}
