import { notifyLog } from "./_notify.js";

export default async function handler(req, res) {
  try {
    throw new Error("Connexion à la base refusée (simulation)");
  } catch (err) {
    await notifyLog({
      level: "CRITICAL", component: "db", message: err.message, stack: err.stack,
      route: "/api/boom", version: "1.0.0", source: "serveur",
    }).catch(() => {});
    res.status(500).json({ error: err.message });
  }
}
