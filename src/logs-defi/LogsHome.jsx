import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Coffee,
  ServerCrash,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import LogsErrorBoundary from "./ErrorBoundary";
import { normalizeApiBase } from "./logger";
import { TasseCafe, Toast, useLogsDefiConfig } from "./ui";
import "./logs-defi.css";

function Panier({ onDeclencher }) {
  const [crash, setCrash] = useState(false);
  if (crash) {
    const article = undefined;
    return <p>{article.prix}</p>; // erreur de rendu volontaire
  }
  return (
    <button
      type="button"
      className="btn btn-tomate"
      onClick={() => {
        onDeclencher();
        setCrash(true);
      }}
    >
      Renverser <ArrowRight size={16} aria-hidden="true" />
    </button>
  );
}

const CARTE_VARIANTS = {
  hidden: { opacity: 0, y: 18 },
  visible: (i) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.34, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] },
  }),
};

export default function LogsHome({
  apiBase,
  adminHref,
  homeHref,
  title,
}) {
  const config = useLogsDefiConfig();
  const base = normalizeApiBase(apiBase ?? config.apiBase);
  const lienAdmin = adminHref ?? config.adminHref ?? "/admin";
  const lienAccueil = homeHref ?? config.homeHref ?? "/";

  const [compteur, setCompteur] = useState(0);
  const [secousse, setSecousse] = useState(0);
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => clearTimeout(timerRef.current);
  }, []);

  function notifierErreur(texte) {
    setCompteur((n) => n + 1);
    setSecousse((s) => s + 1);
    setToast({ id: Date.now(), texte });
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(null), 3200);
  }

  function declencher500() {
    notifierErreur("Erreur 500 envoyée au journal");
    fetch(`${base}/boom`);
  }

  function declencherPromesse() {
    notifierErreur("Promesse rejetée envoyée au journal");
    Promise.reject(new Error("Paiement refusé (promesse rejetée)"));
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

          <a href={lienAdmin} className="btn btn-espresso btn-sm">
            Console admin <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </header>

        <main>
          <section className="hero">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="eyebrow">
                <span className="eyebrow-point" aria-hidden="true" />
                DÉFI OBSERVABILITÉ
              </div>

              <h1 className="hero-titre">
                {title || (
                  <>
                    Un café, <span className="surligne">deux sucres</span>,{" "}
                    <span className="accent-tomate">trois erreurs.</span>
                  </>
                )}
              </h1>

              <p className="hero-intro">
                Un comptoir d&apos;essai pour faire déborder votre application en toute
                tranquillité : déclenchez des pannes réelles côté navigateur ou
                serveur, puis inspectez-les à chaud dans la console.
              </p>

              <div className="hero-actions">
                <a href="#menu" className="btn btn-espresso">
                  Voir le menu des pannes{" "}
                  <ArrowDown size={16} aria-hidden="true" />
                </a>
                <a href={lienAdmin} className="btn btn-fantome">
                  Ouvrir la console{" "}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                duration: 0.4,
                delay: 0.08,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <TasseCafe compteur={compteur} secousse={secousse} />
            </motion.div>
          </section>

          <section id="menu" aria-labelledby="titre-menu">
            <div className="section-entete">
              <div>
                <h2 id="titre-menu" className="section-titre">
                  Au menu aujourd&apos;hui
                </h2>
                <p className="section-sous-titre">
                  Trois spécialités maison, servies immédiatement dans vos
                  journaux.
                </p>
              </div>
            </div>

            <div className="menu-grille">
              <motion.article
                className="carte-menu"
                custom={0}
                variants={CARTE_VARIANTS}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                whileHover={{ y: -4 }}
                transition={{ type: "spring", stiffness: 360, damping: 28 }}
              >
                <span className="carte-numero" aria-hidden="true">
                  01
                </span>
                <div className="carte-entete">
                  <span className="carte-icone" aria-hidden="true">
                    <ShoppingBag size={18} />
                  </span>
                  <span className="tag">Rendu React</span>
                </div>
                <div>
                  <h3 className="carte-titre">Planter le panier</h3>
                  <p className="carte-texte">
                    Lit une propriété sur un article indéfini pendant le rendu.
                    Rattrapé par le garde-fou React avec une référence{" "}
                    <span className="mono">ERR-…</span>.
                  </p>
                </div>
                <div className="carte-pied">
                  <LogsErrorBoundary name="panier" apiBase={base}>
                    <Panier
                      onDeclencher={() =>
                        notifierErreur("Erreur de rendu envoyée au journal")
                      }
                    />
                  </LogsErrorBoundary>
                </div>
              </motion.article>

              <motion.article
                className="carte-menu"
                custom={1}
                variants={CARTE_VARIANTS}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                whileHover={{ y: -4 }}
                transition={{ type: "spring", stiffness: 360, damping: 28 }}
              >
                <span className="carte-numero" aria-hidden="true">
                  02
                </span>
                <div className="carte-entete">
                  <span className="carte-icone" aria-hidden="true">
                    <ServerCrash size={18} />
                  </span>
                  <span className="tag">HTTP 500</span>
                </div>
                <div>
                  <h3 className="carte-titre">Erreur serveur</h3>
                  <p className="carte-texte">
                    Appelle <span className="mono">{base}/boom</span> pour
                    simuler une base de données injoignable et journaliser côté
                    serveur comme côté client.
                  </p>
                </div>
                <div className="carte-pied">
                  <button
                    type="button"
                    className="btn btn-tomate"
                    onClick={declencher500}
                  >
                    Renverser <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </motion.article>

              <motion.article
                className="carte-menu"
                custom={2}
                variants={CARTE_VARIANTS}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                whileHover={{ y: -4 }}
                transition={{ type: "spring", stiffness: 360, damping: 28 }}
              >
                <span className="carte-numero" aria-hidden="true">
                  03
                </span>
                <div className="carte-entete">
                  <span className="carte-icone" aria-hidden="true">
                    <Sparkles size={18} />
                  </span>
                  <span className="tag">Async</span>
                </div>
                <div>
                  <h3 className="carte-titre">Promesse rejetée</h3>
                  <p className="carte-texte">
                    Déclenche un refus de paiement asynchrone sans{" "}
                    <span className="mono">catch</span>, intercepté par le
                    gestionnaire global{" "}
                    <span className="mono">unhandledrejection</span>.
                  </p>
                </div>
                <div className="carte-pied">
                  <button
                    type="button"
                    className="btn btn-tomate"
                    onClick={declencherPromesse}
                  >
                    Renverser <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </motion.article>
            </div>
          </section>
        </main>

        <Toast toast={toast} />
      </div>
    </div>
  );
}
