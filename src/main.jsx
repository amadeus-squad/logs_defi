import React from "react";
import { createRoot } from "react-dom/client";
import { installHandlers } from "./logger";
import App from "./App";
import AdminConsole from "./admin/AdminConsole";
import "./styles.css";
import "./admin/admin-console.css";

installHandlers();

const Page = window.location.pathname.startsWith("/admin") ? AdminConsole : App;
createRoot(document.getElementById("root")).render(<Page />);
