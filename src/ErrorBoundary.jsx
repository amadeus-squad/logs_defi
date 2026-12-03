import React from "react";
import { log } from "./logger";

export default class ErrorBoundary extends React.Component {
  state = { hasError: false, ref: null };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    const entry = log("CRITICAL", this.props.name || "ui", error.message, {
      stack: error.stack + "\n" + (info.componentStack || ""),
    });
    this.setState({ ref: entry.id });
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="erreur">
        <p>Cette partie de l'application a rencontré une erreur.</p>
        <p>Donnez cette référence à l'administrateur : <strong>ERR-{this.state.ref}</strong></p>
        <button onClick={() => this.setState({ hasError: false, ref: null })}>Réessayer</button>
      </div>
    );
  }
}
