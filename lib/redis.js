import { Redis } from "@upstash/redis";

let client;
export function redis() {
  const url = process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN ?
    process.env.KV_REST_API_URL : process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN ?
    process.env.KV_REST_API_TOKEN : process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Stockage indisponible");
  return client ??= new Redis({ url, token, retry: false, signal: () => AbortSignal.timeout(4500) });
}
export const key = (name) => `sentinelle:{observatoire}:${name}`;
