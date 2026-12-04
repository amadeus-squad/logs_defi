import { useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Check, FlaskConical, PackageSearch, Plus, RefreshCw, ShoppingBag, UserRound } from "lucide-react";
import { m } from "motion/react";
import ErrorBoundary from "./ErrorBoundary";
import { breadcrumb, monitoredFetch, newTrace, rejectDeliberately } from "./logger";
import { Brand, Recovery, ThemeControl, useEntrance } from "./ui";

const products = [
  { id: "bag", name: "Sac Horizon", description: "Sac de randonnée · 24 L", price: 79, color: "sauge", alt: "Sac de randonnée olive" },
  { id: "bottle", name: "Gourde Source", description: "Acier isotherme · 750 ml", price: 28, color: "argile", alt: "Gourde en acier couleur argile" },
  { id: "lamp", name: "Lanterne Latitude", description: "Lumière rechargeable · 300 lm", price: 42, color: "ardoise", alt: "Lanterne de camping bleu ardoise" },
];
const euros = (value) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(value);
const operations = {
  checkout: { label: "Valider ma commande", component: "Commande", endpoint: "/api/boom",
    title: "La commande n’a pas pu être validée.", detail: "Votre panier est conservé. Relancez la validation quand vous êtes prêt." },
  profile: { label: "Charger mon profil", component: "Profil", endpoint: "/api/profil",
    title: "Le profil est temporairement inaccessible.", detail: "La connexion a été interrompue. Vos articles restent dans le panier." },
  resource: { label: "Consulter une ressource indisponible", component: "Catalogue", endpoint: "/api/resource",
    title: "Cette ressource est indisponible.", detail: "Vous pouvez revenir au catalogue et retrouver les produits disponibles." },
  products: { label: "Actualiser mes produits", component: "Catalogue",
    title: "Le catalogue n’a pas pu être actualisé.", detail: "Les derniers produits chargés restent disponibles." },
};

function Panier({ open, crash, quantities, change, checkout }) {
  const entrance = useEntrance();
  if (crash) {
    const item = undefined;
    return <p>{item.prix}</p>;
  }
  if (!open) return null;
  const list = products.filter((product) => quantities[product.id] > 0);
  return <m.section {...entrance} className="workspace cart-panel" aria-label="Mon panier">
    <h2><ShoppingBag size={19} aria-hidden="true"/>Mon panier</h2>
    {list.length ? <>
      <ul className="cart-list">{list.map((product) => <li key={product.id}>
        <span><strong>{product.name}</strong><small>{euros(product.price)} l’unité</small></span>
        <div className="button-row">
          <button aria-label={`Retirer un article : ${product.name}`} onClick={() => change(product.id, -1)}>−</button>
          <output aria-label={`Quantité : ${product.name}`}>{quantities[product.id]}</output>
          <button aria-label={`Ajouter un article : ${product.name}`} onClick={() => change(product.id, 1)}>+</button>
        </div>
      </li>)}</ul>
      <p>Total <strong>{euros(list.reduce((sum, product) => sum + product.price * quantities[product.id], 0))}</strong></p>
    </> : <p>Votre panier est vide.</p>}
    <button className="primary" onClick={checkout}>Valider ma commande</button>
  </m.section>;
}

export default function App() {
  const [simulation, setSimulation] = useState(false);
  const [quantities, setQuantities] = useState({});
  const [cart, setCart] = useState({ open: false, crash: false });
  const [recovery, setRecovery] = useState(null);
  const [notice, setNotice] = useState("");
  const [profile, setProfile] = useState(false);
  const [refreshed, setRefreshed] = useState(null);
  const [busy, setBusy] = useState(false);
  const heroEntrance = useEntrance({ y: 18, duration: 0.55 });
  const noticeEntrance = useEntrance({ y: 4 });
  const workbench = useRef(null);
  const count = Object.values(quantities).reduce((sum, value) => sum + value, 0);
  const change = (id, delta) => {
    breadcrumb("cart", delta > 0 ? "Ajout d’un article" : "Retrait d’un article");
    setQuantities((current) => ({ ...current, [id]: Math.max(0, Math.min(99, (current[id] || 0) + delta)) }));
    setNotice(delta > 0 ? "Article ajouté au panier." : "Panier mis à jour.");
  };

  async function run(action, simulate = simulation) {
    if (busy) return;
    const operation = operations[action];
    breadcrumb("ui.click", operation.label);
    setRecovery(null);
    setNotice("");
    if (!simulate && action !== "resource") {
      if (action === "checkout" && !count) return setNotice("Ajoutez un article avant de valider votre commande.");
      if (action === "checkout") {
        const total = products.reduce((sum, item) => sum + item.price * (quantities[item.id] || 0), 0);
        setQuantities({});
        setNotice(`Commande de démonstration confirmée · ${euros(total)}.`);
        return;
      }
      if (action === "profile") setProfile(true);
      if (action === "products") setRefreshed(new Date());
      setNotice({
        profile: "Profil chargé. Vous naviguez en tant qu’invité.",
        products: "Catalogue actualisé.",
      }[action]);
      return;
    }
    if (!simulate) {
      setRecovery({ action, report: null });
      return;
    }
    if (action === "products") {
      setBusy(true);
      const error = new Error("Actualisation du catalogue interrompue (simulation)");
      rejectDeliberately(error, { operation: operation.label, onReport: (report) => {
        setRecovery({ action, report });
        setBusy(false);
      } });
      return;
    }
    setBusy(true);
    let report;
    try {
      const response = await monitoredFetch(operation.endpoint,
        { headers: { "x-sentinelle-demo": "1" } }, {
          traceId: newTrace(), operation: operation.label, component: operation.component,
          reportNotFound: action === "resource",
          onReport: (value) => { report = value; },
          transport: action === "profile" ? async () => { throw new TypeError("Connexion interrompue (simulation)"); } : undefined,
        });
      if (response.ok) setNotice("Opération terminée.");
      else setRecovery({ action, report });
    } catch {
      setRecovery({ action, report });
    } finally {
      setBusy(false);
    }
  }

  const openCart = () => {
    breadcrumb("ui.click", "Consultation du panier");
    setCart({ open: true, crash: simulation });
    workbench.current?.scrollIntoView({ block: "start" });
  };
  const home = () => {
    breadcrumb("recovery", "Retour au catalogue");
    setCart({ open: false, crash: false });
    setRecovery(null);
    setProfile(false);
  };

  return <div className="shop">
    <header className="shop-nav"><a href="/" className="brand-link"><Brand shop /></a>
      <nav aria-label="Boutique">
        <a className="shop-catalogue-link" href="#catalogue">Équipements</a>
        <a className="shop-console-link" href="/admin" aria-label="Console Sentinelle">
          <span>Console <span className="shop-console-name">Sentinelle</span></span><ArrowUpRight aria-hidden="true" size={15}/>
        </a>
        <ThemeControl />
        <button className="shop-cart-button" aria-label={`Consulter mon panier, ${count} article${count === 1 ? "" : "s"}`} onClick={openCart}>
          <ShoppingBag size={18} aria-hidden="true"/><span>Mon panier</span><span className="count" aria-hidden="true">{count}</span>
        </button>
      </nav>
    </header>
    <section className="shop-hero">
      <img className="hero-photo" src="/sillage/alpine-trail.webp"
        srcSet="/sillage/alpine-trail-small.webp 850w, /sillage/alpine-trail.webp 1680w"
        sizes="100vw" alt="" fetchPriority="high"/>
      <m.div {...heroEntrance} className="hero-inner">
        <span className="hero-kicker">Équipements de plein air</span>
        <h1>Le dehors<br/>vous appelle.</h1>
        <p>Des essentiels de randonnée pour vos sorties à la journée.</p>
        <a href="#catalogue" className="hero-link">Explorer les équipements <ArrowDown aria-hidden="true" size={18}/></a>
      </m.div>
    </section>
    <main className="shop-main">
      <div ref={workbench} className="shop-workbench">
      <section className="simulation"><div className="simulation-description"><span className="simulation-mark"><FlaskConical size={20} aria-hidden="true"/></span>
        <div><h2>Mode simulation</h2>
        <p>{simulation ? "Sentinelle observe les erreurs déclenchées dans la boutique." : "Déclenchez des erreurs contrôlées dans la boutique et suivez-les dans Sentinelle."}</p></div></div>
        <label className="switch"><input type="checkbox" role="switch" aria-label="Mode simulation" checked={simulation} onChange={(event) => setSimulation(event.target.checked)} />
          <span>{simulation ? "Activé" : "Désactivé"}</span></label>
      </section>
      <div className="shop-actions">
        <button disabled={busy} onClick={() => run("products")}><RefreshCw size={16} aria-hidden="true"/>{operations.products.label}</button>
        <button disabled={busy} onClick={() => run("profile")}><UserRound size={16} aria-hidden="true"/>{operations.profile.label}</button>
        <button disabled={busy} onClick={() => run("resource")}><PackageSearch size={16} aria-hidden="true"/>{operations.resource.label}</button>
        {busy && <span role="status">Opération en cours…</span>}
        {notice && <m.span {...noticeEntrance} key={notice} className="toast shop-notice" role="status">
          <Check size={16} aria-hidden="true"/>{notice}
        </m.span>}
      </div>
      {recovery && <Recovery title={operations[recovery.action].title} report={recovery.report}
        onRetry={recovery.action === "resource" ? undefined : () => {
          breadcrumb("recovery", "Nouvelle tentative après un incident");
          run(recovery.action, false);
        }} onHome={home}>{operations[recovery.action].detail}</Recovery>}
      {profile && <section className="workspace" aria-label="Mon profil">
        <div className="section-heading"><h2>Mon profil</h2><button onClick={() => setProfile(false)}>Fermer le profil</button></div>
        <p>Compte invité · Les commandes restent dans cette démonstration.</p>
      </section>}
      <ErrorBoundary name="Panier" onRetry={() => setCart({ open: true, crash: false })} onHome={home}>
        <Panier {...cart} quantities={quantities} change={change} checkout={() => run("checkout")} />
      </ErrorBoundary>
      </div>
      <section id="catalogue"><div className="section-heading catalogue-heading"><h2>Les équipements</h2><span>{products.length} articles
        {refreshed && ` · Actualisé à ${refreshed.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`}</span></div>
        <div className="products">{products.map((product) => <article key={product.id}>
          <div className={`product-art ${product.color}`}><img src={`/sillage/${product.id}.webp`} alt={product.alt} loading="lazy"/></div>
          <div className="product-copy">
            <div className="product-title"><h3>{product.name}</h3><strong>{euros(product.price)}</strong></div>
            <p>{product.description}</p>
            <button onClick={() => change(product.id, 1)}><Plus size={17} aria-hidden="true"/>Ajouter au panier</button>
          </div>
        </article>)}</div>
      </section>
    </main>
    <footer className="shop-footer"><Brand /><p>Chaque erreur raconte une histoire. Sentinelle vous aide à la comprendre.</p>
      <a href="/admin">Ouvrir la console <ArrowUpRight aria-hidden="true" size={15}/></a></footer>
  </div>;
}
