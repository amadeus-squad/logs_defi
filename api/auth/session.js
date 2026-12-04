import { admin } from "../../lib/auth.js";
import { method, unavailable } from "../../lib/http.js";

export default async function handler(req, res) {
  if (!method(req, res, "GET")) return;
  try {
    if (await admin(req, res)) return res.status(200).json({ ok: true });
  } catch {
    return unavailable(res);
  }
}
