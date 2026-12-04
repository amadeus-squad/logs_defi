import { createContext, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, animate, motion, useAnimate } from "motion/react";
import {
  Activity,
  AlertOctagon,
  Clock,
  Copy,
  Layers,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { installLogHandlers } from "./logger";

/* ---------- Contexte & Provider ---------- */

const LogsDefiContext = createContext({
  apiBase: "/api",
  adminHref: "/admin",
  homeHref: "/",
});

export function useLogsDefiConfig() {
  return useContext(LogsDefiContext);
}

export function LogsDefiProvider({
  apiBase = "/api",
  adminHref = "/admin",
  homeHref = "/",
  installHandlers = false,
  children,
}) {
  useEffect(() => {
    if (installHandlers) {
      installLogHandlers({ apiBase });
    }
  }, [apiBase, installHandlers]);

  return (
    <MotionConfig reducedMotion="user">
      <LogsDefiContext.Provider value={{ apiBase, adminHref, homeHref }}>
        {children}
      </LogsDefiContext.Provider>
    </MotionConfig>
  );
}

/* ---------- Constantes & formateurs ---------- */

export const CAUSES = {
  db: "Base injoignable : vérifier le service Upstash/DB et les variables d'environnement, puis redéployer.",
  api: "Appel API en échec : consulter les logs Vercel de la fonction concernée.",
  panier:
    "Erreur de rendu : donnée manquante (undefined). À transmettre à l'équipe de développement avec la stack.",
  promise: "Promesse non gérée : ajouter un try/catch autour de l'appel asynchrone.",
  global: "Exception JavaScript non attrapée : voir la stack et le fichier source.",
};

export const PERIODES = [
  { valeur: "1", libelle: "1 h" },
  { valeur: "24", libelle: "24 h" },
  { valeur: "0", libelle: "Tout" },
];

export const NIVEAUX = ["WARNING", "ERROR", "CRITICAL"];

export function formatDateFr(ts) {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTempsRelatif(ts) {
  if (!ts) return "—";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 1000));
  if (diffSec < 45) return "à l'instant";
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `il y a ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.floor(h / 24);
  return `il y a ${j} j`;
}

/* ---------- Illustration Tasse & Compteur ---------- */

const FISSURES = [
  "M 118 112 L 111 128 L 120 142 L 114 156",
  "M 152 108 L 146 123 L 155 135 L 148 148",
  "M 96 132 L 106 144 L 99 158 L 107 167",
];

export function TasseCafe({ compteur, secousse }) {
  const [tasseScope, animateTasse] = useAnimate();
  const fissuresActives = Math.min(compteur, 3);

  useEffect(() => {
    if (secousse === 0) return;
    animateTasse(
      tasseScope.current,
      { rotate: [0, -7, 6, -4, 2, 0] },
      { duration: 0.45, ease: "easeInOut" }
    );
  }, [secousse, animateTasse, tasseScope]);

  return (
    <div className="scene-cafe">
      <motion.div
        className="postit"
        key={compteur}
        initial={{ scale: 0.92, rotate: 4 }}
        animate={{ scale: 1, rotate: 4 }}
        transition={{ type: "spring", stiffness: 380, damping: 24 }}
        aria-live="polite"
      >
        <span className="postit-nb">{compteur}</span>
        <span className="postit-libelle">
          {compteur <= 1 ? "erreur servie" : "erreurs servies"}
        </span>
      </motion.div>

      <div ref={tasseScope} style={{ transformOrigin: "center 72%" }}>
        <svg
          className="tasse-svg"
          viewBox="0 0 260 230"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Illustration d'une tasse de café fumante avec deux sucres"
        >
          <path
            className="vapeur-ligne"
            d="M 102 82 C 94 64, 112 52, 102 34"
            stroke="var(--creme)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            className="vapeur-ligne v2"
            d="M 128 76 C 120 56, 138 44, 128 24"
            stroke="var(--creme)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            className="vapeur-ligne v3"
            d="M 154 82 C 146 64, 164 52, 154 34"
            stroke="var(--creme)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          <motion.g
            animate={{ y: [0, -6, 0], rotate: [-8, -4, -8] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "54px 102px" }}
          >
            <rect
              x="40"
              y="88"
              width="24"
              height="24"
              rx="4"
              fill="var(--surface)"
              stroke="var(--encre)"
              strokeWidth="2.5"
            />
            <circle cx="48" cy="96" r="1.4" fill="var(--creme)" />
            <circle cx="56" cy="103" r="1.4" fill="var(--creme)" />
          </motion.g>

          <motion.g
            animate={{ y: [0, -8, 0], rotate: [10, 15, 10] }}
            transition={{
              duration: 4.1,
              repeat: Infinity,
              ease: "easeInOut",
              delay: 0.6,
            }}
            style={{ transformOrigin: "212px 110px" }}
          >
            <rect
              x="198"
              y="96"
              width="22"
              height="22"
              rx="4"
              fill="var(--surface)"
              stroke="var(--encre)"
              strokeWidth="2.5"
            />
            <circle cx="206" cy="104" r="1.3" fill="var(--creme)" />
            <circle cx="212" cy="111" r="1.3" fill="var(--creme)" />
          </motion.g>

          <ellipse
            cx="128"
            cy="192"
            rx="84"
            ry="15"
            fill="var(--surface-2)"
            stroke="var(--encre)"
            strokeWidth="3"
          />
          <ellipse
            cx="128"
            cy="191"
            rx="54"
            ry="7"
            fill="none"
            stroke="var(--creme)"
            strokeWidth="2"
          />

          <path
            d="M 182 114 C 214 114, 214 162, 178 164"
            stroke="var(--encre)"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 183 124 C 201 124, 201 153, 180 154"
            stroke="var(--creme)"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />

          <path
            d="M 74 102 L 182 102 L 174 168 C 171 182, 152 190, 128 190 C 104 190, 85 182, 82 168 Z"
            fill="var(--surface)"
            stroke="var(--encre)"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />

          <ellipse
            cx="128"
            cy="102"
            rx="54"
            ry="11"
            fill="var(--cafe-liquide)"
            stroke="var(--encre)"
            strokeWidth="3"
          />
          <path
            d="M 94 102 C 110 97, 142 97, 158 103"
            stroke="var(--creme)"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.7"
          />

          {FISSURES.slice(0, fissuresActives).map((d, idx) => (
            <motion.path
              key={idx}
              d={d}
              stroke="var(--tomate)"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}

/* ---------- Toast ---------- */

export function Toast({ toast, ok = false }) {
  return (
    <div className="toast-zone" aria-live="polite" aria-atomic="true">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            className="toast"
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
          >
            <span
              className={`toast-point${ok ? " ok" : ""}`}
              aria-hidden="true"
            />
            <span>{toast.texte}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Cartes de statistiques ---------- */

function NombreAnime({ valeur }) {
  const [affiche, setAffiche] = useState(valeur);
  const precedent = useRef(0);

  useEffect(() => {
    const controls = animate(precedent.current, valeur, {
      duration: 0.45,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setAffiche(Math.round(v)),
    });
    precedent.current = valeur;
    return () => controls.stop();
  }, [valeur]);

  return <span>{affiche}</span>;
}

export function CartesStats({ total, critiques, nbTypes, derniereTs }) {
  return (
    <section className="stats-grille" aria-label="Indicateurs clés">
      <div className="stat-carte">
        <div className="stat-libelle">
          <span>Occurrences</span>
          <Activity size={16} aria-hidden="true" />
        </div>
        <div className="stat-valeur">
          <NombreAnime valeur={total} />
        </div>
      </div>

      <div className="stat-carte critique">
        <div className="stat-libelle">
          <span>Critiques</span>
          <AlertOctagon size={16} aria-hidden="true" />
        </div>
        <div className="stat-valeur">
          <NombreAnime valeur={critiques} />
        </div>
      </div>

      <div className="stat-carte">
        <div className="stat-libelle">
          <span>Types d&apos;erreur</span>
          <Layers size={16} aria-hidden="true" />
        </div>
        <div className="stat-valeur">
          <NombreAnime valeur={nbTypes} />
        </div>
      </div>

      <div className="stat-carte">
        <div className="stat-libelle">
          <span>Dernière erreur</span>
          <Clock size={16} aria-hidden="true" />
        </div>
        <div className="stat-valeur-temps">{formatTempsRelatif(derniereTs)}</div>
      </div>
    </section>
  );
}

/* ---------- Graphique horaire ---------- */

function TooltipCafe({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="tooltip-cafe">
      <div className="tooltip-heure">{point.cle}h UTC</div>
      <div className="tooltip-val">
        {point.total} {point.total > 1 ? "erreurs" : "erreur"}
      </div>
    </div>
  );
}

export function GrapheHeures({ donnees, cleFiltre }) {
  return (
    <section className="carte" aria-labelledby="titre-graphe">
      <div className="carte-titre-ligne">
        <h2 id="titre-graphe">Erreurs par heure (UTC)</h2>
        <span className="carte-sous-titre">
          {donnees.length
            ? `${donnees.length} créneau${donnees.length > 1 ? "x" : ""} horaire${donnees.length > 1 ? "s" : ""}`
            : "Aucune donnée sur la période"}
        </span>
      </div>

      <div className="graphe-zone">
        {donnees.length === 0 ? (
          <div className="etat-vide">Rien à tracer pour ces filtres.</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              key={cleFiltre}
              data={donnees}
              margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
            >
              <defs>
                <linearGradient id="degradeTomate" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--tomate)" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="var(--tomate)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 4"
                vertical={false}
                stroke="var(--trait)"
              />
              <XAxis
                dataKey="heure"
                tick={{ fill: "var(--encre-douce)", fontSize: 12 }}
                axisLine={{ stroke: "var(--trait)" }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "var(--encre-douce)", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<TooltipCafe />} />
              <Area
                type="monotone"
                dataKey="total"
                stroke="var(--tomate)"
                strokeWidth={2.5}
                fill="url(#degradeTomate)"
                animationDuration={350}
                activeDot={{
                  r: 5,
                  fill: "var(--tomate)",
                  stroke: "var(--surface)",
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}

/* ---------- Tiroir de détail ---------- */

export function TiroirDetail({ groupe, onFermer, onCopier }) {
  useEffect(() => {
    if (!groupe) return;
    function surTouche(e) {
      if (e.key === "Escape") onFermer();
    }
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [groupe, onFermer]);

  const premier = groupe?.items?.[0];

  return (
    <AnimatePresence>
      {groupe && (
        <>
          <motion.div
            className="drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onFermer}
            aria-hidden="true"
          />

          <motion.aside
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-titre"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 340, damping: 30 }}
          >
            <div className="drawer-entete">
              <div>
                <div className="drawer-badges">
                  <span className={`badge-niv ${groupe.level}`}>
                    {groupe.level === "CRITICAL" && (
                      <span className="point-pulse" aria-hidden="true" />
                    )}
                    {groupe.level}
                  </span>
                  <span className="chip-composant">{groupe.component}</span>
                </div>
                <h2 id="drawer-titre" className="drawer-titre">
                  {groupe.message || "Erreur sans message"}
                </h2>
              </div>

              <button
                type="button"
                className="btn-fermer"
                onClick={onFermer}
                aria-label="Fermer le panneau de détail"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="drawer-corps">
              <div className="callout-cause">
                <div className="callout-titre">Cause probable</div>
                <p>
                  {CAUSES[groupe.component] ||
                    "Non documentée : transmettre à l'équipe de développement."}
                </p>
              </div>

              <div className="meta-grille">
                <div className="meta-item">
                  <div className="meta-cle">Occurrences</div>
                  <div className="meta-val">{groupe.count}</div>
                </div>
                <div className="meta-item">
                  <div className="meta-cle">Version</div>
                  <div className="meta-val mono">{premier?.version || "—"}</div>
                </div>
                <div className="meta-item">
                  <div className="meta-cle">Première vue</div>
                  <div className="meta-val">{formatDateFr(groupe.first)}</div>
                </div>
                <div className="meta-item">
                  <div className="meta-cle">Dernière vue</div>
                  <div className="meta-val">{formatDateFr(groupe.last)}</div>
                </div>
                <div className="meta-item" style={{ gridColumn: "1 / -1" }}>
                  <div className="meta-cle">Route</div>
                  <div className="meta-val mono">{premier?.route || "—"}</div>
                </div>
              </div>

              <div>
                <div className="drawer-section-titre">Références</div>
                <div className="refs-liste">
                  {groupe.items.slice(0, 10).map((item) => (
                    <span key={item.id + item.ts} className="ref-chip">
                      ERR-{item.id}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="drawer-section-titre">Dernier événement (JSON)</div>
                <pre className="code-json">{JSON.stringify(premier, null, 2)}</pre>
              </div>
            </div>

            <div className="drawer-pied">
              <button
                type="button"
                className="btn btn-fantome"
                onClick={onFermer}
              >
                Fermer
              </button>
              <button
                type="button"
                className="btn btn-espresso"
                onClick={() => onCopier(premier)}
              >
                <Copy size={16} aria-hidden="true" />
                Copier le rapport
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
