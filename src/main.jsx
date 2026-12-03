import React from "react";
import { createRoot } from "react-dom/client";
import { installHandlers } from "./logger";
import App from "./App";
import AdminLogs from "./AdminLogs";
import "./styles.css";

const cleanup = installHandlers();
if (import.meta.hot) import.meta.hot.dispose(cleanup);

const Page = /^\/admin\/?$/.test(window.location.pathname) ? AdminLogs : App;
createRoot(document.getElementById("root")).render(<Page />);
