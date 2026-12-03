import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { key, redis } from "./redis.js";
import { record } from "./events.js";

export function method(req, res, ...allowed) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (allowed.includes(req.method)) return true;
  res.setHeader("Allow", allowed.join(", "));
  res.status(405).json({ error: "Méthode indisponible." });
  return false;
}

export function json(req, res, limit = 24_576) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] || "")) {
    res.status(415).json({ error: "Une requête JSON est attendue." });
    return null;
  }
  try {
    if (Number(req.headers["content-length"]) > limit) {
      res.status(413).json({ error: "Rapport trop volumineux." });
      return null;
    }
    let body = req.body;
    if (Buffer.byteLength(typeof body === "string" ? body : JSON.stringify(body ?? null)) > limit) {
      res.status(413).json({ error: "Rapport trop volumineux." });
      return null;
    }
    if (typeof body === "string") body = JSON.parse(body);
    if (!record(body)) throw new Error();
    return body;
  } catch {
    res.status(400).json({ error: "Données invalides." });
    return null;
  }
}

const rateScript = `
local global = tonumber(redis.call('GET', KEYS[1]) or '0')
if global >= tonumber(ARGV[1]) then return 0 end
local count = redis.call('INCR', KEYS[2])
if count == 1 then redis.call('EXPIRE', KEYS[2], ARGV[3]) end
if count > tonumber(ARGV[2]) then return 0 end
if redis.call('INCR', KEYS[1]) == 1 then redis.call('EXPIRE', KEYS[1], ARGV[3]) end
return 1
`;

export async function rate(req, res, scope, global, limit, seconds) {
  const forwarded = req.headers["x-vercel-forwarded-for"];
  const ip = process.env.VERCEL === "1" && typeof forwarded === "string" && isIP(forwarded) ?
    forwarded : req.socket?.remoteAddress || "shared";
  const identifier = createHash("sha256").update(ip).digest("hex").slice(0, 24);
  const bucket = Math.floor(Date.now() / (seconds * 1000));
  const prefix = `rate:${scope}:${bucket}`;
  const allowed = await redis().eval(rateScript, [key(prefix), key(`${prefix}:${identifier}`)], [global, limit, seconds]);
  if (!allowed) {
    res.setHeader("Retry-After", String(seconds - Math.floor(Date.now() / 1000) % seconds));
    res.status(429).json({ error: "Trop de requêtes. Réessayez plus tard." });
  }
  return Boolean(allowed);
}

export function unavailable(res) {
  return res.status(503).json({ error: "Stockage momentanément indisponible." });
}

export function mutation(req, res) {
  if (req.headers["x-sentinelle-action"] === "1" &&
      (!req.headers["sec-fetch-site"] || req.headers["sec-fetch-site"] === "same-origin")) return true;
  res.status(403).json({ error: "Origine de la requête non autorisée." });
  return false;
}
