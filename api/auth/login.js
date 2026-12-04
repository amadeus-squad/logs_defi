import { login, validKey } from "../../lib/auth.js";
import { json, method, mutation, rate, unavailable } from "../../lib/http.js";

export default async function handler(req, res) {
  if (!method(req, res, "POST") || !mutation(req, res)) return;
  const input = json(req, res, 1024);
  if (!input) return;
  try {
    if (!await rate(req, res, "login", 100, 8, 300)) return;
    if (!validKey(input.key)) return res.status(401).json({ error: "Clé d’administration incorrecte." });
    login(res);
    return res.status(200).json({ ok: true });
  } catch {
    return unavailable(res);
  }
}
