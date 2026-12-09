"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { cookies } from "next/headers";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { createSession, destroySession, hashPassword, hashToken, requireMerchant, requireStamper, verifyPassword } from "./auth";
import { CONSENT_VERSION, isHex, latinDigits, newCardToken, normalizeOmanPhone, slugify } from "./util";
import { STAMP_ICONS } from "./icons";
import { lookOf } from "./card-look";
import { allow } from "./rate-limit";
import { sendMail } from "./mail";
import { baseUrl } from "./url";
import { LANG_COOKIE, custLang, isCardLang, isLang } from "./i18n";
import { getT } from "./lang";
import { accessOf, isOpen, isPlan } from "./billing";
import { retireGoogleCard, syncGoogleCard, syncGoogleShop } from "./google-wallet";
import { LOGO_MAX_BYTES } from "./logo";

const str = (f: FormData, k: string, max = 120) => String(f.get(k) ?? "").trim().slice(0, max);
/** Passwords: 8 to 200 characters (a cap stops megabyte-long inputs from tying up scrypt). */
const PW_MAX = 200;
const pwBad = (pw: string) => pw.length < 8 || pw.length > PW_MAX;
const pwIn = (f: FormData, k: string) => String(f.get(k) ?? "").slice(0, PW_MAX + 1);
// Checked against when the email has no account, so a wrong email takes as long as a wrong password.
let dummyHash: Promise<string> | null = null;

/* ---------- merchant accounts ---------- */

export async function signup(f: FormData) {
  const ownerName = str(f, "ownerName");
  const shopName = str(f, "shopName");
  const email = str(f, "email").toLowerCase();
  const password = pwIn(f, "password");
  const phone = normalizeOmanPhone(str(f, "phone", 20));
  const city = str(f, "city", 40) || null;
  const businessType = str(f, "businessType", 40) || null;

  if (!ownerName || !shopName) redirect("/signup?e=missing");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect("/signup?e=email");
  if (pwBad(password)) redirect("/signup?e=password");
  if (!(await allow("signup", 5, 60 * 60_000))) redirect("/signup?e=slow");
  if (!phone) redirect("/signup?e=phone");
  if (await db.merchant.findUnique({ where: { email } })) redirect("/signup?e=taken");

  const m = await db.merchant.create({
    data: {
      ownerName, shopName, email, phone, city, businessType,
      passwordHash: await hashPassword(password),
      slug: slugify(shopName),
      program: { create: { reward: (await getT()).t.card.defaultReward } },
    },
  });
  await createSession(m.id);
  redirect("/dashboard/card?welcome=1");
}

/** Checks the email and password; on success the session cookie is set. */
async function tryLogin(f: FormData): Promise<"ok" | "bad" | "slow"> {
  const email = str(f, "email").toLowerCase();
  if (!(await allow("login", 8, 15 * 60_000)) || !(await allow("login-email", 8, 15 * 60_000, email))) return "slow";
  const m = await db.merchant.findUnique({ where: { email } });
  const password = pwIn(f, "password");
  if (!m) {
    await verifyPassword(password, await (dummyHash ??= hashPassword("not-a-real-password")));
    return "bad";
  }
  if (!(await verifyPassword(password, m.passwordHash))) return "bad";
  if (m.resetTokenHash) await db.merchant.update({ where: { id: m.id }, data: { resetTokenHash: null, resetExpiresAt: null } });
  await createSession(m.id);
  return "ok";
}

/** Plain form post (no JavaScript): redirects. */
export async function login(f: FormData) {
  const r = await tryLogin(f);
  if (r === "slow") redirect("/login?e=slow");
  if (r === "bad") redirect("/login?e=1");
  redirect("/dashboard");
}

/** The login page's form: answers instead of redirecting, so the page can shake on a wrong password
 *  or show the check mark before it moves on to the dashboard. */
export async function loginStep(_prev: { r: "ok" | "bad" | "slow"; n: number; email: string } | null, f: FormData) {
  // the email goes back so the form, which React clears after each send, can keep it
  return { r: await tryLogin(f), n: Date.now(), email: str(f, "email") };
}

/* ---------- forgotten password ---------- */

const RESET_MINUTES = 60;

/** Always ends on the same "check your email" page, so it never reveals which emails have accounts. */
export async function requestPasswordReset(f: FormData) {
  const email = str(f, "email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect("/forgot?e=email");
  if (!(await allow("reset", 5, 60 * 60_000)) || !(await allow("reset-email", 3, 60 * 60_000, email))) redirect("/forgot?e=slow");
  const m = await db.merchant.findUnique({ where: { email } });
  if (m) {
    const token = newCardToken() + newCardToken();
    await db.merchant.update({
      where: { id: m.id },
      data: { resetTokenHash: hashToken(token), resetExpiresAt: new Date(Date.now() + RESET_MINUTES * 60_000) },
    });
    const link = `${await baseUrl()}/reset/${token}`;
    const { t } = await getT();
    await sendMail(m.email, t.forgot.mailSubject, t.forgot.mailBody(m.ownerName, m.shopName, link));
  }
  redirect("/forgot?sent=1");
}

export async function resetPassword(f: FormData) {
  const token = str(f, "token", 80);
  const password = pwIn(f, "password");
  if (!(await allow("reset-use", 10, 10 * 60_000))) redirect(`/reset/${token}?e=slow`);
  if (pwBad(password)) redirect(`/reset/${token}?e=password`);
  if (password !== String(f.get("confirm") ?? "")) redirect(`/reset/${token}?e=match`);
  const m = await db.merchant.findUnique({ where: { resetTokenHash: hashToken(token) } });
  if (!m || !m.resetExpiresAt || m.resetExpiresAt < new Date()) redirect(`/reset/${token}?e=invalid`);
  const passwordHash = await hashPassword(password);
  // Use the link once (a second tab or double submit finds no match), and sign the owner
  // out everywhere; staff devices stay signed in.
  const used = await db.$transaction(async (tx) => {
    const r = await tx.merchant.updateMany({
      where: { id: m.id, resetTokenHash: hashToken(token) },
      data: { passwordHash, resetTokenHash: null, resetExpiresAt: null },
    });
    if (r.count === 1) await tx.session.deleteMany({ where: { merchantId: m.id, staffId: null } });
    return r.count === 1;
  });
  if (!used) redirect(`/reset/${token}?e=invalid`);
  await destroySession();
  await createSession(m.id);
  redirect("/dashboard?pw=1");
}

/** Language switch (dashboard and sign-in pages). Re-renders the current page. */
export async function setLang(f: FormData) {
  const lang = f.get("lang");
  if (!isLang(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 365 * 864e2, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  revalidatePath("/", "layout");
}

/* ---------- shop settings (owner) ---------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SETTINGS = "/dashboard/settings";

export async function saveShopInfo(f: FormData) {
  const m = await requireMerchant();
  const ownerName = str(f, "ownerName", 60);
  const shopName = str(f, "shopName", 60);
  const phone = normalizeOmanPhone(str(f, "phone", 20));
  if (!ownerName || !shopName) redirect(`${SETTINGS}?s=shop&e=missing#shop`);
  if (!phone) redirect(`${SETTINGS}?s=shop&e=phone#shop`);
  await db.merchant.update({
    where: { id: m.id },
    data: { ownerName, shopName, phone, city: str(f, "city", 40) || null, businessType: str(f, "businessType", 40) || null },
  });
  // Saved Google Wallet cards show the shop name, phone (call / WhatsApp links) and city.
  if (shopName !== m.shopName || phone !== m.phone || (str(f, "city", 40) || null) !== m.city) {
    const base = await baseUrl();
    after(() => syncGoogleShop(m.id, base));
  }
  revalidatePath("/dashboard", "layout");
  redirect(`${SETTINGS}?s=shop&ok=shop#shop`);
}

/** Changing the sign-in email needs the current password. */
export async function changeEmail(f: FormData) {
  const m = await requireMerchant();
  if (!(await allow("settings-pw", 8, 15 * 60_000, m.id))) redirect(`${SETTINGS}?s=email&e=slow#email`);
  const email = str(f, "email").toLowerCase();
  if (!EMAIL_RE.test(email)) redirect(`${SETTINGS}?s=email&e=email#email`);
  if (!(await verifyPassword(pwIn(f, "password"), m.passwordHash))) redirect(`${SETTINGS}?s=email&e=wrongpw#email`);
  if (email !== m.email) {
    if (await db.merchant.findUnique({ where: { email } })) redirect(`${SETTINGS}?s=email&e=taken#email`);
    // A reset link sent to the old address must not keep working.
    await db.merchant.update({ where: { id: m.id }, data: { email, resetTokenHash: null, resetExpiresAt: null } });
  }
  redirect(`${SETTINGS}?s=email&ok=email#email`);
}

/** New password: needs the current one, then signs the owner out of every other device. */
export async function changePassword(f: FormData) {
  const m = await requireMerchant();
  if (!(await allow("settings-pw", 8, 15 * 60_000, m.id))) redirect(`${SETTINGS}?s=password&e=slow#password`);
  const next = pwIn(f, "newPassword");
  if (!(await verifyPassword(pwIn(f, "current"), m.passwordHash))) redirect(`${SETTINGS}?s=password&e=wrongpw#password`);
  if (pwBad(next)) redirect(`${SETTINGS}?s=password&e=password#password`);
  if (next !== String(f.get("confirm") ?? "")) redirect(`${SETTINGS}?s=password&e=match#password`);
  await db.$transaction([
    db.merchant.update({ where: { id: m.id }, data: { passwordHash: await hashPassword(next), resetTokenHash: null, resetExpiresAt: null } }),
    db.session.deleteMany({ where: { merchantId: m.id, staffId: null } }),
  ]);
  await createSession(m.id); // this device stays signed in
  redirect(`${SETTINGS}?s=password&ok=password#password`);
}

/* ---------- subscription ---------- */

/** Pay for a plan. The payment gateway isn't connected yet, so this explains how to pay for now (see lib/billing.ts). */
export async function startCheckout(f: FormData) {
  await requireMerchant();
  const plan = f.get("plan");
  if (!isPlan(plan)) redirect("/dashboard/billing");
  redirect(`/dashboard/billing?e=soon&plan=${plan}`);
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

/* ---------- loyalty card settings ---------- */

export async function saveProgram(f: FormData) {
  const m = await requireMerchant();
  const visits = Number(f.get("visitsRequired"));
  const cooldown = Number(f.get("cooldownMinutes"));
  const icon = str(f, "stampIcon", 20);
  const color = str(f, "color", 7);
  const accent = str(f, "accent", 7);
  const reward = str(f, "reward", 60);
  if (!Number.isInteger(visits) || visits < 3 || visits > 20) redirect("/dashboard/card?e=visits");
  if (!reward) redirect("/dashboard/card?e=reward");
  const data = {
    visitsRequired: visits,
    reward,
    stampIcon: icon in STAMP_ICONS ? icon : "star",
    color: isHex(color) ? color : "#2F3B22",
    accent: isHex(accent) ? accent : "#D9A441",
    cooldownMinutes: [0, 60, 240, 720, 1440].includes(cooldown) ? cooldown : 240,
    terms: str(f, "terms", 300) || null,
    cardLang: isCardLang(f.get("cardLang")) ? String(f.get("cardLang")) : "ar",
  };
  const look = lookOf({ cardStyle: f.get("cardStyle"), pattern: f.get("pattern"), stampShape: f.get("stampShape"), cardFont: f.get("cardFont") });
  Object.assign(data, { cardStyle: look.style, pattern: look.pattern, stampShape: look.shape, cardFont: look.font });
  const shopName = str(f, "shopName", 60);
  await db.$transaction([
    db.program.upsert({ where: { merchantId: m.id }, update: data, create: { ...data, merchantId: m.id } }),
    ...(shopName ? [db.merchant.update({ where: { id: m.id }, data: { shopName } })] : []),
  ]);
  const base = await baseUrl();
  after(() => syncGoogleShop(m.id, base)); // saved Google Wallet cards pick up the new name and colour
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/card?saved=1");
}

/* ---------- shop logo ---------- */

/** PNG made by the browser from the owner's image (LogoUpload resizes it to 512x512 first). */
export async function uploadLogo(f: FormData) {
  const m = await requireMerchant();
  const back = (q: string): never => redirect(`/dashboard/card?${q}#logo`);
  if (!(await allow("logo", 20, 60 * 60_000, m.id))) back("e=logo");
  const file = f.get("logo");
  if (!(file instanceof File) || file.size === 0 || file.size > LOGO_MAX_BYTES) back("e=logo");
  const buf = Buffer.from(await (file as File).arrayBuffer());
  // A real PNG: signature, IHDR first, sane size. Anything else is refused (never served as-is).
  const png = buf.length > 24 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) &&
    buf.subarray(12, 16).toString("latin1") === "IHDR";
  const w = png ? buf.readUInt32BE(16) : 0, h = png ? buf.readUInt32BE(20) : 0;
  if (!png || w < 64 || h < 64 || w > 1024 || h > 1024) back("e=logo");
  const now = new Date();
  await db.$transaction([
    db.shopLogo.upsert({ where: { merchantId: m.id }, update: { data: buf }, create: { merchantId: m.id, data: buf } }),
    db.merchant.update({ where: { id: m.id }, data: { logoAt: now } }),
  ]);
  const base = await baseUrl();
  after(() => syncGoogleShop(m.id, base));
  revalidatePath("/dashboard", "layout");
  back("logo=saved");
}

export async function removeLogo() {
  const m = await requireMerchant();
  await db.$transaction([
    db.shopLogo.deleteMany({ where: { merchantId: m.id } }),
    db.merchant.update({ where: { id: m.id }, data: { logoAt: null } }),
  ]);
  const base = await baseUrl();
  after(() => syncGoogleShop(m.id, base));
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/card?logo=removed#logo");
}

/* ---------- customer joins from the counter QR ---------- */


/** "?l=en" style suffix, only for shops that let the customer choose. */
const langQuery = (cardLang: string, lang: string, sep: "?" | "&") => (cardLang === "both" ? `${sep}l=${lang}` : "");

export async function joinCard(f: FormData) {
  const slug = str(f, "slug", 60);
  const shop = await db.merchant.findUnique({ where: { slug }, include: { program: true } });
  if (!shop || !shop.program) redirect("/");
  const cardLang = shop.program.cardLang;
  const lang = custLang(cardLang, f.get("l"));
  const back = (e: string) => `/j/${slug}?e=${e}${langQuery(cardLang, lang, "&")}`;
  // Per visitor, and per shop so nobody can flood one shop's customer list with fake sign-ups.
  if (!(await allow("join", 10, 10 * 60_000)) || !(await allow("join-shop", 120, 60 * 60_000, shop.id))) redirect(back("slow"));
  const name = str(f, "name", 60);
  const phone = normalizeOmanPhone(str(f, "phone", 20));
  if (!name) redirect(back("name"));
  if (!phone) redirect(back("phone"));
  if (f.get("consent") !== "on") redirect(back("consent"));
  if (!isOpen(accessOf(shop))) redirect(back("paused"));

  // One card per phone per shop. We never hand an existing card to an unverified visitor
  // (anyone could type someone else's number); the shop re-sends the link from the dashboard.
  const existing = await db.customer.findUnique({ where: { merchantId_phone: { merchantId: shop.id, phone } } });
  if (existing) redirect(back("exists"));

  const card = await db.card.create({
    data: {
      token: newCardToken(),
      merchant: { connect: { id: shop.id } },
      customer: {
        create: {
          // The consent record names the wording's version and the language it was shown in.
          merchantId: shop.id, name, phone, consentAt: new Date(), consentVersion: `${CONSENT_VERSION}-${lang}`,
          marketingOptIn: f.get("marketing") === "on",
        },
      },
    },
  });
  redirect(`/c/${card.token}?new=1${langQuery(cardLang, lang, "&")}`);
}

/* ---------- customer self-service (from the card page, keyed by the card token) ---------- */

async function cardForSelfService(f: FormData) {
  const token = str(f, "token", 40);
  const card = await db.card.findUnique({ where: { token }, include: { merchant: { include: { program: true } } } });
  if (!card) redirect("/");
  const cardLang = card.merchant.program?.cardLang ?? "ar";
  const lang = custLang(cardLang, f.get("l"));
  return { card, token, cardLang, lang };
}

export async function setMarketing(f: FormData) {
  const { card, token, cardLang, lang } = await cardForSelfService(f);
  await db.customer.update({ where: { id: card.customerId }, data: { marketingOptIn: f.get("on") === "1" } });
  redirect(`/c/${token}?pref=1${langQuery(cardLang, lang, "&")}`);
}

export async function deleteMyCard(f: FormData) {
  const { card, token, cardLang, lang } = await cardForSelfService(f);
  if (f.get("confirm") !== "on") redirect(`/c/${token}?e=confirm${langQuery(cardLang, lang, "&")}`);
  await db.customer.delete({ where: { id: card.customerId } }); // cascades to card and stamps
  after(() => retireGoogleCard(card.id));
  redirect(`/deleted?l=${lang}`);
}

/* ---------- stamping (called from the scanner) ---------- */

export type ScanResult =
  | { ok: false; error: ScanError; minutes?: number }
  | {
      ok: true;
      action: "stamped" | "redeemed" | "lookup" | "undone";
      cardToken: string;
      customer: string;
      stamps: number;
      required: number;
      reward: string;
      rewardReady: boolean;
      cooldownLeftMin: number;
      lastEventId?: string;
    };

/** The scanner shows these in the dashboard language. */
export type ScanError = "notYours" | "full" | "notFull" | "race" | "cooldown" | "expired" | "undoGone";
const NOT_YOURS = "notYours" as const;
const RACE = "race" as const;

/** Accepts a raw card token or a full card URL from the QR code. */
function extractToken(raw: string) {
  const s = latinDigits(String(raw ?? "").trim().slice(0, 300));
  const m = s.match(/\/c\/([A-Za-z0-9_-]{8,40})/);
  return m ? m[1] : s.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
}

async function loadCard(merchantId: string, raw: string) {
  const token = extractToken(raw);
  if (!token) return null;
  const card = await db.card.findFirst({ where: { token, merchantId }, include: { customer: true } });
  if (card || token.length < 8 || token.length >= 16) return card;
  // The member code shown in Google Wallet is the first 8 characters of the card code: accept it when typed,
  // only among this shop's cards, ignoring upper/lower case, and only if it matches exactly one card.
  const found = await db.card.findMany({
    where: { merchantId, token: { startsWith: token, mode: "insensitive" } },
    include: { customer: true },
    take: 2,
  });
  return found.length === 1 ? found[0] : null;
}

function summarize(card: { token: string; stamps: number; lastStampAt: Date | null; customer: { name: string } },
  p: { visitsRequired: number; reward: string; cooldownMinutes: number }) {
  const since = card.lastStampAt ? (Date.now() - card.lastStampAt.getTime()) / 60000 : Infinity;
  return {
    cardToken: card.token,
    customer: card.customer.name,
    stamps: card.stamps,
    required: p.visitsRequired,
    reward: p.reward,
    rewardReady: card.stamps >= p.visitsRequired,
    cooldownLeftMin: Math.max(0, Math.ceil(p.cooldownMinutes - since)),
  };
}

export async function lookupCard(raw: string): Promise<ScanResult> {
  const { merchant: m } = await requireStamper();
  if (!isOpen(accessOf(m))) return { ok: false, error: "expired" };
  const card = await loadCard(m.id, raw);
  if (!card || !m.program) return { ok: false, error: NOT_YOURS };
  return { ok: true, action: "lookup", ...summarize(card, m.program) };
}

export async function addStamp(raw: string): Promise<ScanResult> {
  const { merchant: m, staff } = await requireStamper();
  if (!isOpen(accessOf(m))) return { ok: false, error: "expired" };
  const p = m.program;
  const card = await loadCard(m.id, raw);
  if (!card || !p) return { ok: false, error: NOT_YOURS };
  const s = summarize(card, p);
  if (s.rewardReady) return { ok: false, error: "full" };
  if (s.cooldownLeftMin > 0) return { ok: false, error: "cooldown", minutes: s.cooldownLeftMin };

  const now = new Date();
  // Conditional update + log row in one transaction: a double scan can't land twice,
  // and every counted stamp has its audit row.
  const evId = await db.$transaction(async (tx) => {
    const res = await tx.card.updateMany({
      where: { id: card.id, stamps: card.stamps },
      data: { stamps: { increment: 1 }, totalVisits: { increment: 1 }, lastStampAt: now },
    });
    if (res.count === 0) return null;
    const ev = await tx.stamp.create({ data: { cardId: card.id, merchantId: m.id, staffId: staff?.id ?? null, kind: "stamp", createdAt: now } });
    return ev.id;
  });
  if (!evId) return { ok: false, error: RACE };
  await pushWallet(card.id, true);
  revalidatePath("/dashboard", "layout");
  return { ok: true, action: "stamped", lastEventId: evId, ...summarize({ ...card, stamps: card.stamps + 1, lastStampAt: now }, p) };
}

export async function redeemReward(raw: string): Promise<ScanResult> {
  const { merchant: m, staff } = await requireStamper();
  if (!isOpen(accessOf(m))) return { ok: false, error: "expired" };
  const p = m.program;
  const card = await loadCard(m.id, raw);
  if (!card || !p) return { ok: false, error: NOT_YOURS };
  if (card.stamps < p.visitsRequired) return { ok: false, error: "notFull" };
  const evId = await db.$transaction(async (tx) => {
    const res = await tx.card.updateMany({
      where: { id: card.id, stamps: card.stamps },
      data: { stamps: 0, rewardsRedeemed: { increment: 1 } },
    });
    if (res.count === 0) return null;
    return (await tx.stamp.create({ data: { cardId: card.id, merchantId: m.id, staffId: staff?.id ?? null, kind: "redeem" } })).id;
  });
  if (!evId) return { ok: false, error: RACE };
  await pushWallet(card.id);
  revalidatePath("/dashboard", "layout");
  return { ok: true, action: "redeemed", lastEventId: evId, ...summarize({ ...card, stamps: 0 }, p) };
}

/** A customer found by name or phone in the scanner (when the card's code isn't at hand). */
export type CardMatch = { token: string; name: string; phoneEnd: string; stamps: number; required: number };

/** Search this shop's cards by part of the customer's name or the last digits of their phone. */
export async function searchCards(q: string): Promise<{ ok: false; error: ScanError } | { ok: true; matches: CardMatch[] }> {
  const { merchant: m } = await requireStamper();
  if (!isOpen(accessOf(m))) return { ok: false, error: "expired" };
  const p = m.program;
  const s = String(q ?? "").trim().slice(0, 60);
  const digits = latinDigits(s).replace(/\D/g, "");
  if (!p || s.length < 2) return { ok: true, matches: [] };
  const or: Prisma.CustomerWhereInput[] = [{ name: { contains: s, mode: "insensitive" } }];
  if (digits.length >= 3) or.push({ phone: { endsWith: digits } });
  const cards = await db.card.findMany({
    where: { merchantId: m.id, customer: { OR: or } },
    include: { customer: true },
    orderBy: { lastStampAt: { sort: "desc", nulls: "last" } },
    take: 8,
  });
  return {
    ok: true,
    matches: cards.map((c) => ({
      token: c.token, name: c.customer.name, phoneEnd: c.customer.phone.replace(/\D/g, "").slice(-4),
      stamps: c.stamps, required: p.visitsRequired,
    })),
  };
}

const UNDO_MINUTES = 15;

/** Undo from the scan screen: the stamp or redemption just made, by the same person, within 15 minutes,
 *  and only while it is still the card's latest event. Safe against double taps. */
export async function undoScan(eventId: string): Promise<ScanResult> {
  const { merchant: m, staff } = await requireStamper();
  const p = m.program;
  if (!p) return { ok: false, error: NOT_YOURS };
  const id = String(eventId ?? "").slice(0, 40);
  const card = await db.$transaction(async (tx) => {
    const ev = await tx.stamp.findFirst({
      where: { id, merchantId: m.id, voided: false, staffId: staff?.id ?? null, createdAt: { gt: new Date(Date.now() - UNDO_MINUTES * 60000) } },
    });
    if (!ev) return null;
    const latest = await tx.stamp.findFirst({ where: { cardId: ev.cardId, voided: false }, orderBy: { createdAt: "desc" } });
    if (latest?.id !== ev.id) return null;
    if ((await tx.stamp.updateMany({ where: { id: ev.id, voided: false }, data: { voided: true } })).count !== 1) return null;
    if (ev.kind === "stamp") {
      const prev = await tx.stamp.findFirst({ where: { cardId: ev.cardId, kind: "stamp", voided: false }, orderBy: { createdAt: "desc" } });
      await tx.card.updateMany({
        where: { id: ev.cardId, stamps: { gt: 0 } },
        data: { stamps: { decrement: 1 }, totalVisits: { decrement: 1 }, lastStampAt: prev?.createdAt ?? null },
      });
    } else {
      // a redemption always happens on a full card, so undoing it fills the card again
      await tx.card.updateMany({ where: { id: ev.cardId, stamps: 0 }, data: { stamps: p.visitsRequired, rewardsRedeemed: { decrement: 1 } } });
    }
    return tx.card.findUnique({ where: { id: ev.cardId }, include: { customer: true } });
  });
  if (!card) return { ok: false, error: "undoGone" };
  await pushWallet(card.id);
  revalidatePath("/dashboard", "layout");
  return { ok: true, action: "undone", ...summarize(card, p) };
}

/** After the response is sent, update the customer's saved wallet card with the new stamp count.
 *  notify: a new stamp may reach "one left" or "reward ready", which also sends a phone notification. */
async function pushWallet(cardId: string, notify = false) {
  const base = await baseUrl();
  after(() => syncGoogleCard(cardId, base, { notify }));
}

/** Undo the latest stamp of a card (owner fixes a mistake). Safe against double submits. */
export async function voidStamp(f: FormData) {
  const m = await requireMerchant();
  const id = str(f, "id", 40);
  const cardId = await db.$transaction(async (tx) => {
    const ev = await tx.stamp.findFirst({ where: { id, merchantId: m.id, kind: "stamp", voided: false } });
    if (!ev) return null;
    // Only the card's most recent event can be undone, so a stamp from before a redemption stays put.
    const latest = await tx.stamp.findFirst({ where: { cardId: ev.cardId, voided: false }, orderBy: { createdAt: "desc" } });
    if (latest?.id !== ev.id) return null;
    const marked = await tx.stamp.updateMany({ where: { id: ev.id, voided: false }, data: { voided: true } });
    if (marked.count !== 1) return null;
    const prev = await tx.stamp.findFirst({
      where: { cardId: ev.cardId, kind: "stamp", voided: false },
      orderBy: { createdAt: "desc" },
    });
    await tx.card.updateMany({
      where: { id: ev.cardId, stamps: { gt: 0 } },
      data: { stamps: { decrement: 1 }, totalVisits: { decrement: 1 }, lastStampAt: prev?.createdAt ?? null },
    });
    return ev.cardId;
  });
  if (cardId) await pushWallet(cardId);
  revalidatePath("/dashboard", "layout");
}

/* ---------- staff (owner only) ---------- */

const INVITE_HOURS = 24;

async function issueInvite(staffId: string) {
  const token = newCardToken() + newCardToken();
  await db.staff.update({
    where: { id: staffId },
    data: { inviteTokenHash: hashToken(token), inviteExpiresAt: new Date(Date.now() + INVITE_HOURS * 36e5), lastSeenAt: null },
  });
  return token;
}

export async function addStaff(f: FormData) {
  const m = await requireMerchant();
  const name = str(f, "name", 40);
  if (!name) redirect("/dashboard/staff?e=name");
  if ((await db.staff.count({ where: { merchantId: m.id, active: true } })) >= 20) redirect("/dashboard/staff?e=max");
  const s = await db.staff.create({ data: { merchantId: m.id, name } });
  const token = await issueInvite(s.id);
  redirect(`/dashboard/staff?invite=${token}&who=${s.id}`);
}

/** New login link; also signs the employee out of every device. */
export async function newStaffLink(f: FormData) {
  const m = await requireMerchant();
  const s = await db.staff.findFirst({ where: { id: str(f, "id", 40), merchantId: m.id, active: true } });
  if (!s) redirect("/dashboard/staff");
  await db.session.deleteMany({ where: { staffId: s.id } });
  const token = await issueInvite(s.id);
  redirect(`/dashboard/staff?invite=${token}&who=${s.id}`);
}

export async function removeStaff(f: FormData) {
  const m = await requireMerchant();
  const s = await db.staff.findFirst({ where: { id: str(f, "id", 40), merchantId: m.id } });
  if (s) {
    await db.$transaction([
      db.session.deleteMany({ where: { staffId: s.id } }),
      db.staff.update({ where: { id: s.id }, data: { active: false, inviteTokenHash: null, inviteExpiresAt: null } }),
    ]);
  }
  revalidatePath("/dashboard/staff");
  redirect("/dashboard/staff?removed=1");
}

/** The employee taps "sign in" on the link page. One-time: the link stops working after this. */
export async function acceptStaffInvite(f: FormData) {
  const token = str(f, "token", 80);
  if (!(await allow("staff-invite", 10, 10 * 60_000))) redirect(`/staff/${token}?e=slow`);
  const s = await db.staff.findUnique({ where: { inviteTokenHash: hashToken(token) } });
  if (!s || !s.active || !s.inviteExpiresAt || s.inviteExpiresAt < new Date()) redirect(`/staff/${token}?e=invalid`);
  const used = await db.staff.updateMany({
    where: { id: s.id, inviteTokenHash: hashToken(token) },
    data: { inviteTokenHash: null, inviteExpiresAt: null, lastSeenAt: new Date() },
  });
  if (used.count !== 1) redirect(`/staff/${token}?e=invalid`);
  await destroySession();
  await createSession(s.merchantId, s.id);
  redirect("/dashboard/scan?hello=1");
}
