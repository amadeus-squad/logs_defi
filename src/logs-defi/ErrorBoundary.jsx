import React from "react";
import { motion } from "motion/react";
import { Coffee, RotateCcw } from "lucide-react";
import { log } from "./logger";

export default class LogsErrorBoundary extends React.Component {
  state = { hasError: false, ref: null };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    const entry = log("CRITICAL", this.props.name || "ui", error.message, {
      stack: error.stack + "\n" + (info.componentStack || ""),
      apiBase: this.props.apiBase,
    });
    this.setState({ ref: entry.id });
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <motion.div
        className="erreur-cafe"
        role="alert"
        initial={{ opacity: 0, scale: 0.94, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 360, damping: 26 }}
      >
        <div className="erreur-cafe-titre">
          <Coffee size={17} aria-hidden="true" />
          <span>Oups, cette partie a renversé son café.</span>
        </div>
        {this.state.ref && (
          <div className="erreur-cafe-ref">ERR-{this.state.ref}</div>
        )}
        <div>
          <button
            type="button"
            className="btn btn-fantome btn-sm"
            onClick={() => this.setState({ hasError: false, ref: null })}
          >
            <RotateCcw size={15} aria-hidden="true" />
            Réessayer
          </button>
        </div>
      </motion.div>
    );
  }
}
