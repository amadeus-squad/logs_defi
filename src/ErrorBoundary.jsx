import React from "react";
import { breadcrumb, log, markBoundaryError, normalizeError } from "./logger";
import { Recovery } from "./ui";

export default class ErrorBoundary extends React.Component {
  state = { hasError: false, report: null };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    markBoundaryError(error);
    const normalized = normalizeError(error);
    breadcrumb("recovery", "Ouverture de l’interface de secours du panier");
    const message = normalized.kind === "TypeError" && /reading 'prix'/.test(normalized.message) ?
      "Accès au prix d’un article absent pendant le rendu du panier" : normalized.message;
    const report = log("CRITICAL", "Panier", message, { ...normalized, componentStack: info.componentStack });
    this.setState({ report });
  }

  recover = (action) => {
    breadcrumb("recovery", "Récupération du panier");
    action();
    this.setState({ hasError: false, report: null });
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return <Recovery report={this.state.report} title="Le panier a rencontré une erreur."
      onRetry={() => this.recover(this.props.onRetry)} onHome={() => this.recover(this.props.onHome)}>
      Vos articles sont conservés. Vous pouvez rouvrir le panier ou poursuivre votre visite.
    </Recovery>;
  }
}
