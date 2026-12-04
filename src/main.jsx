import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { LazyMotion } from "motion/react";
import "@fontsource-variable/manrope";
import "@fontsource-variable/bricolage-grotesque";
import { installHandlers } from "./logger";
import "./styles.css";

const cleanup = installHandlers();
if (import.meta.hot) import.meta.hot.dispose(cleanup);

const Page = /^\/admin\/?$/.test(window.location.pathname) ?
  lazy(() => import("./AdminLogs")) : lazy(() => import("./App"));
const loadMotion = () => import("./motionFeatures.js").then((module) => module.default);

createRoot(document.getElementById("root")).render(
  <LazyMotion features={loadMotion} strict>
    <Suspense fallback={<main className="skeleton" role="status">Chargement de Sentinelle…</main>}>
      <Page />
    </Suspense>
  </LazyMotion>,
);
