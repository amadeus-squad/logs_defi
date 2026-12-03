import { logout } from "../../lib/auth.js";
import { method, mutation, unavailable } from "../../lib/http.js";

export default async function handler(req, res) {
  if (!method(req, res, "POST") || !mutation(req, res)) return;
  try {
    await logout(req, res);
    return res.status(200).json({ ok: true });
  } catch {
    return unavailable(res);
  }
}
