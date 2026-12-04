import { method } from "../lib/http.js";

export default function handler(req, res) {
  if (!method(req, res, "GET")) return;
  return res.status(404).json({ error: "Cette ressource n’est plus disponible." });
}
