import { useState } from "react";
import ErrorBoundary from "./ErrorBoundary";
import { breadcrumb, monitoredFetch, newTrace, rejectDeliberately } from "./logger";
import { Brand, Recovery, ThemeControl } from "./ui";

const products = [
  { id: "bag", name: "Sac Horizon", description: "Sac de randonnée · 24 L", price: 79, color: "sauge" },
  { id: "bottle", name: "Gourde Source", description: "Acier isotherme · 750 ml", price: 28, color: "argile" },
  { id: "lamp", name: "Lanterne Latitude", description: "Lumière rechargeable · 300 lm", price: 42, color: "ardoise" },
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
  if (crash) {
    const item = undefined;
    return <p>{item.prix}</p>;
  }
  if (!open) return null;
  const list = products.filter((product) => quantities[product.id] > 0);
  return <section className="workspace" aria-label="Mon panier">
    <h2>Mon panier</h2>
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
  </section>;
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
        <button onClick={openCart}>Consulter mon panier <span className="count">{count}</span></button>
        <a href="/admin">Console Sentinelle</a>
        <ThemeControl />
      </nav>
    </header>
    <section className="shop-hero">
      <div className="landscape" aria-hidden="true"><i/><i/><i/><i/></div>
      <div className="hero-inner"><span>Collection plein air</span><h1>Équipez vos<br/>échappées.</h1>
        <p>Des essentiels pour les chemins courts et les longues journées dehors.</p>
        <a href="#catalogue" className="hero-link">Voir les équipements ↓</a></div>
    </section>
    <main className="shop-main">
      <section className="simulation"><div><h2>Mode simulation</h2>
        <p>{simulation ? "Les échecs provoqués dans la boutique sont suivis par Sentinelle." : "Activez les incidents contrôlés pour tester la collecte et le diagnostic."}</p></div>
        <label className="switch"><input type="checkbox" role="switch" aria-label="Mode simulation" checked={simulation} onChange={(event) => setSimulation(event.target.checked)} />
          <span>{simulation ? "Activé" : "Désactivé"}</span></label>
      </section>
      <div className="shop-actions">
        <button disabled={busy} onClick={() => run("products")}>{operations.products.label}</button>
        <button disabled={busy} onClick={() => run("profile")}>{operations.profile.label}</button>
        <button disabled={busy} onClick={() => run("resource")}>{operations.resource.label}</button>
        {busy && <span role="status">Opération en cours…</span>}
        {notice && <span className="toast" role="status">{notice}</span>}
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
      <section id="catalogue"><div className="section-heading"><h2>Les équipements</h2><span>{products.length} articles
        {refreshed && ` · Actualisé à ${refreshed.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`}</span></div>
        <div className="products">{products.map((product) => <article key={product.id}>
          <div className={`product-art ${product.color}`} aria-hidden="true"><div className={`object ${product.id}`}><i/><b/></div></div>
          <div className="product-title"><h3>{product.name}</h3><strong>{euros(product.price)}</strong></div>
          <p>{product.description}</p><button onClick={() => change(product.id, 1)}>Ajouter au panier</button>
        </article>)}</div>
      </section>
    </main>
    <footer className="shop-footer"><Brand /><p>Chaque erreur raconte une histoire. Sentinelle vous aide à la comprendre.</p>
      <a href="/admin">Ouvrir la console</a></footer>
  </div>;
}
