import React from "react";
import { createRoot } from "react-dom/client";
import { installHandlers } from "./logger";
import { LogsAdmin, LogsDefiProvider, LogsHome } from "./logs-defi";
import "./styles.css";

installHandlers();

const isAdmin = window.location.pathname.startsWith("/admin");

createRoot(document.getElementById("root")).render(
  <LogsDefiProvider apiBase="/api" adminHref="/admin" homeHref="/">
    {isAdmin ? <LogsAdmin /> : <LogsHome />}
  </LogsDefiProvider>
);
