import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { redis, key } from "./redis.js";

const ttl = 8 * 60 * 60;
const cookie = "sentinelle_admin";
const digest = (value) => createHash("sha256").update(value).digest();
const equal = (a, b) => timingSafeEqual(digest(a), digest(b));
const sign = (payload) => createHmac("sha256", process.env.SESSION_SECRET || process.env.ADMIN_KEY)
  .update("sentinelle:" + payload).digest("base64url");
const attributes = () => `; Path=/; HttpOnly; SameSite=Strict${process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview" || process.env.NODE_ENV === "production" ? "; Secure" : ""}`;

export function validKey(value) {
  return Boolean(process.env.ADMIN_KEY && typeof value === "string" && equal(value, process.env.ADMIN_KEY));
}

export function login(res) {
  const payload = `${randomUUID()}.${Math.floor(Date.now() / 1000) + ttl}`;
  res.setHeader("Set-Cookie", `${cookie}=${payload}.${sign(payload)}${attributes()}; Max-Age=${ttl}`);
}

function read(req) {
  if (!process.env.ADMIN_KEY) return null;
  const token = (req.headers.cookie || "").split(/;\s*/).find((part) => part.startsWith(cookie + "="))?.slice(cookie.length + 1);
  if (!token || !/^[a-f0-9-]{36}\.\d{10}\.[\w-]{43}$/.test(token)) return null;
  const [id, expires, signature] = token.split(".");
  if (Number(expires) <= Date.now() / 1000 || !equal(signature, sign(`${id}.${expires}`))) return null;
  return { id, expires: Number(expires) };
}

export async function admin(req, res) {
  const session = read(req);
  if (session && !await redis().get(key(`revoked:${session.id}`))) return true;
  res.status(401).json({ error: "Connectez-vous à la console Sentinelle." });
  return false;
}

export async function logout(req, res) {
  const session = read(req);
  res.setHeader("Set-Cookie", `${cookie}=${attributes()}; Max-Age=0`);
  if (session) await redis().set(key(`revoked:${session.id}`), "1", { ex: Math.max(1, session.expires - Math.floor(Date.now() / 1000)) });
}
