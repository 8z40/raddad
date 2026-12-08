import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { cache } from "react";
import { db } from "./db";

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const COOKIE = "raddad_session";
const DAYS = 30;

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scryptAsync(pw, salt, 64);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function verifyPassword(pw: string, stored: string) {
  const [saltHex, keyHex] = stored.split(":");
  if (!saltHex || !keyHex) return false;
  const key = await scryptAsync(pw, Buffer.from(saltHex, "hex"), 64);
  const want = Buffer.from(keyHex, "hex");
  return want.length === key.length && timingSafeEqual(want, key);
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(merchantId: string, staffId: string | null = null) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await db.session.create({ data: { tokenHash: sha(token), merchantId, staffId, expiresAt } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha(token) } });
  jar.delete(COOKIE);
}

export const hashToken = sha;

/** Who is signed in: the shop owner (staff = null) or an active staff member. */
export const getAuth = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({
    where: { tokenHash: sha(token) },
    include: { merchant: { include: { program: true } }, staff: true },
  });
  if (!s) return null;
  if (s.expiresAt < new Date()) {
    await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    return null;
  }
  if (s.staffId && (!s.staff || !s.staff.active)) return null;
  return { merchant: s.merchant, staff: s.staff };
});

/** The signed-in shop owner, or null (staff don't count). */
export async function getMerchant() {
  const a = await getAuth();
  return a && !a.staff ? a.merchant : null;
}

/** Owner-only pages and actions. Staff are sent to the scan screen. */
export async function requireMerchant() {
  const a = await getAuth();
  if (!a) redirect("/login");
  if (a.staff) redirect("/dashboard/scan");
  return a.merchant;
}

/** Platform admins: shop owners whose email is listed in ADMIN_EMAILS (comma-separated). */
const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

export async function isAdmin() {
  const a = await getAuth();
  return !!a && !a.staff && adminEmails().includes(a.merchant.email.toLowerCase());
}

/** /admin pages and actions. Anyone else gets a plain 404, so the panel's existence isn't advertised. */
export async function requireAdmin() {
  const a = await getAuth();
  if (!a || a.staff || !adminEmails().includes(a.merchant.email.toLowerCase())) notFound();
  return a.merchant;
}

/** Scan, stamp and redeem: the owner or any active staff member. */
export async function requireStamper() {
  const a = await getAuth();
  if (!a) redirect("/login");
  return a;
}
