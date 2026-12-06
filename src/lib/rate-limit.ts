import "server-only";
import { headers } from "next/headers";

// Simple in-memory sliding window. Enough for a single server during the pilot;
// move to Redis (or the database) once there is more than one instance.
const hits = new Map<string, number[]>();

/**
 * The client's IP. Behind a load balancer (AWS ALB, CloudFront, nginx) the proxy APPENDS the
 * address it saw to X-Forwarded-For, so the trustworthy entry is the last one; the first entries
 * are whatever the client sent and can be faked to dodge the limits.
 * TRUSTED_PROXIES = how many proxies sit in front of the app (default 1).
 */
export async function clientIp() {
  const h = await headers();
  const chain = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXIES) || 1);
  return chain[chain.length - hops] ?? chain[0] ?? h.get("x-real-ip")?.trim() ?? "local";
}

/**
 * Returns false once the caller has made `max` calls within `windowMs`.
 * Without `account`, the limit is per IP. With `account` (an email, a shop id), the limit is
 * per account whatever the IP, so changing IPs doesn't help a password guesser.
 */
export async function allow(key: string, max: number, windowMs: number, account = "") {
  const id = account ? `${key}:acct:${account}` : `${key}:ip:${await clientIp()}`;
  const now = Date.now();
  const recent = (hits.get(id) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(id, recent);
    return false;
  }
  recent.push(now);
  hits.set(id, recent);
  if (hits.size > 10_000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return true;
}
