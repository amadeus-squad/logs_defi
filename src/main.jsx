import React from "react";
import { createRoot } from "react-dom/client";
import { installHandlers } from "./logger";
import App from "./App";
import AdminLogs from "./AdminLogs";
import "./styles.css";

installHandlers();

const Page = window.location.pathname.startsWith("/admin") ? AdminLogs : App;
createRoot(document.getElementById("root")).render(<Page />);
