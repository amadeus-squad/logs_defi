import { saveLog } from "./_redis.js";

export default async function handler(req, res) {
  try {
    throw new Error("Connexion à la base refusée (simulation)");
  } catch (err) {
    await saveLog({
      level: "CRITICAL", component: "db", message: err.message, stack: err.stack,
      route: "/api/boom", version: "1.0.0", source: "serveur",
    }).catch(() => {});
    res.status(500).json({ error: err.message });
  }
}
