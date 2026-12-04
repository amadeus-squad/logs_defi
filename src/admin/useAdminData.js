import { useEffect, useMemo, useState } from "react";
import { clearStoredLogs, getStoredLogs } from "../logger";

export const CAUSES = {
  db: "Service ou API injoignable : vérifier la configuration et les logs Vercel.",
  api: "Appel API en échec : consulter les logs Vercel de la fonction concernée.",
  panier: "Erreur de rendu : donnée manquante (undefined). À transmettre à l'équipe de développement avec la stack.",
  promise: "Promesse non gérée : ajouter un try/catch autour de l'appel asynchrone.",
  global: "Exception JavaScript non attrapée : voir la stack et le fichier source.",
};

export const PERIODES = [
  ["1", "1 dernière heure"],
  ["24", "24 dernières heures"],
  ["48", "48 dernières heures"],
  ["168", "7 derniers jours"],
  ["0", "Tout"],
];

const newId = () => Math.random().toString(16).slice(2, 8);

const MODELES_DEMO = [
  {
    level: "CRITICAL",
    component: "panier",
    message: "Cannot read properties of undefined (reading 'prix')",
    status: 500,
  },
  {
    level: "ERROR",
    component: "api",
    message: "HTTP 500 sur /api/boom",
    status: 500,
  },
  {
    level: "ERROR",
    component: "promise",
    message: "Paiement refusé (promesse rejetée)",
    status: 500,
  },
  {
    level: "CRITICAL",
    component: "api",
    message: "Réseau injoignable : /api/log",
    status: 0,
  },
  {
    level: "ERROR",
    component: "global",
    message: "Unexpected token < in JSON at position 0",
    status: 500,
  },
  {
    level: "CRITICAL",
    component: "db",
    message: "Timeout base de données (Upstash)",
    status: 504,
  },
  {
    level: "ERROR",
    component: "db",
    message: "Connexion Upstash refusée",
    status: 503,
  },
  {
    level: "WARNING",
    component: "api",
    message: "HTTP 404 sur /api/logs",
    status: 404,
  },
  {
    level: "WARNING",
    component: "db",
    message: "Latence élevée sur la base Redis",
    status: 200,
  },
  {
    level: "WARNING",
    component: "panier",
    message: "Quantité maximale atteinte",
    status: 409,
  },
  {
    level: "ERROR",
    component: "global",
    message: "Cannot read properties of null (reading 'length')",
    status: 500,
  },
  {
    level: "ERROR",
    component: "api",
    message: "HTTP 500 sur /api/log",
    status: 500,
  },
];

function makeDemoLogs() {
  const now = Date.now();
  const routes = ["/", "/admin", "/panier", "/debug"];
  const logs = [];

  for (let i = 0; i < 72; i++) {
    const modele = MODELES_DEMO[i % MODELES_DEMO.length];
    const hoursAgo = i % 47;
    const minutesAgo = Math.floor(Math.random() * 59);
    const ts = new Date(
      now - hoursAgo * 3600 * 1000 - minutesAgo * 60 * 1000
    ).toISOString();

    logs.push({
      id: newId(),
      ts,
      level: modele.level,
      component: modele.component,
      message: modele.message,
      route: routes[i % routes.length],
      version: "1.0.0",
      userAgent: "Mozilla/5.0 (jeu de démonstration)",
      source: i % 3 === 0 ? "serveur" : "client",
      status: modele.status,
      stack: `Error: ${modele.message}\n    at demo-${modele.component}.js:${10 + i}:7`,
    });
  }

  logs.sort((a, b) => (a.ts < b.ts ? 1 : -1));
  logs[0].id = "demo01";
  return logs;
}

export function useAdminData() {
  const [logs, setLogs] = useState([]);
  const [msg, setMsg] = useState("");
  const [level, setLevel] = useState("");
  const [component, setComponent] = useState("");
  const [q, setQ] = useState("");
  const [periode, setPeriode] = useState("48");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const demo = new URLSearchParams(window.location.search).get("demo");
    if (demo === "1") {
      setLogs(makeDemoLogs());
      setMsg("Mode démo : 72 erreurs fictives chargées.");
      return;
    }

    const stored = getStoredLogs();
    setLogs(stored);
    if (stored.length > 0) {
      setMsg(`${stored.length} log(s) enregistré(s) localement.`);
    }

    const onStorage = () => {
      if (new URLSearchParams(window.location.search).get("demo") !== "1") {
        setLogs(getStoredLogs());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function load() {
    const stored = getStoredLogs();
    setLogs(stored);
    setMsg(
      stored.length > 0
        ? `${stored.length} log(s) local(aux) actualisé(s).`
        : "Aucun log enregistré localement."
    );
  }

  function loadDemo() {
    setLogs(makeDemoLogs());
    setMsg("Mode démo : 72 erreurs fictives chargées.");
  }

  function clear() {
    clearStoredLogs();
    setLogs([]);
    setSelected(null);
    setMsg("Logs locaux vidés.");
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
    filtered.forEach((l) => {
      const h = l.ts.slice(0, 13);
      m[h] = (m[h] || 0) + 1;
    });
    return Object.entries(m).sort();
  }, [filtered]);

  const max = Math.max(1, ...parHeure.map(([, n]) => n));

  const components = useMemo(
    () => [...new Set(logs.map((l) => l.component))].sort(),
    [logs]
  );

  const stats = useMemo(() => {
    const levels = { WARNING: 0, ERROR: 0, CRITICAL: 0 };
    filtered.forEach((l) => {
      levels[l.level] = (levels[l.level] || 0) + 1;
    });
    return {
      total: filtered.length,
      groups: groups.length,
      components: new Set(filtered.map((l) => l.component)).size,
      critical: levels.CRITICAL,
      errors: levels.ERROR,
      warnings: levels.WARNING,
      levels,
    };
  }, [filtered, groups]);

  const topComponents = useMemo(() => {
    const m = {};
    filtered.forEach((l) => {
      m[l.component] = (m[l.component] || 0) + 1;
    });
    return Object.entries(m)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({ name, count }));
  }, [filtered]);

  const heure = (ts) =>
    new Date(ts).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

  useEffect(() => {
    setSelected(null);
  }, [level, component, q, periode, logs]);

  return {
    logs,
    msg,
    level,
    setLevel,
    component,
    setComponent,
    q,
    setQ,
    periode,
    setPeriode,
    selected,
    setSelected,
    load,
    loadDemo,
    clear,
    filtered,
    groups,
    parHeure,
    max,
    components,
    stats,
    topComponents,
    heure,
  };
}
