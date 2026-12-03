import { useState } from "react";
import ErrorBoundary from "./ErrorBoundary";

function Panier() {
  const [crash, setCrash] = useState(false);
  if (crash) {
    const article = undefined;
    return <p>{article.prix}</p>; // erreur de rendu volontaire
  }
  return <button onClick={() => setCrash(true)}>Planter le panier (rendu)</button>;
}

export default function App() {
  return (
    <main>
      <h1>Application de démonstration</h1>
      <p>Placez ici votre sujet général. Les boutons ci-dessous simulent les trois erreurs de la démo.</p>

      <section>
        <h2>Simuler un plantage</h2>
        <ErrorBoundary name="panier"><Panier /></ErrorBoundary>
        <button onClick={() => fetch("/api/boom")}>Erreur serveur (HTTP 500)</button>
        <button onClick={() => Promise.reject(new Error("Paiement refusé (promesse rejetée)"))}>
          Promesse rejetée
        </button>
      </section>

      <p><a href="/admin">Ouvrir la console d'administration</a></p>
    </main>
  );
}
