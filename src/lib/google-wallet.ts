import "server-only";
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import { db } from "./db";
import { logoPath } from "./logo";

/**
 * Google Wallet loyalty cards, with no SDK: a signed JWT for the "Save to Google Wallet" link,
 * and the Wallet REST API (OAuth via the same service account) to update a card after each stamp.
 *
 * Settings:
 *  GOOGLE_WALLET_ISSUER_ID        the issuer id from the Google Pay & Wallet Console
 *  GOOGLE_WALLET_SERVICE_ACCOUNT  the service account key: the JSON itself, or a path to the .json file
 *                                 (GOOGLE_WALLET_KEY_FILE and GOOGLE_WALLET_SA_JSON are read too)
 *  GOOGLE_WALLET_DEFAULT_LOGO     optional https logo used while the app runs on localhost
 *
 * One LoyaltyClass per shop (name, logo, colour) and one LoyaltyObject per customer card.
 */

type ServiceAccount = { client_email: string; private_key: string };

// Only a key that was found is remembered: a key file added later works without restarting the server.
let saCache: ServiceAccount | null = null;
let warned = false;
function serviceAccount(): ServiceAccount | null {
  if (saCache) return saCache;
  const raw = (process.env.GOOGLE_WALLET_SERVICE_ACCOUNT || process.env.GOOGLE_WALLET_SA_JSON || process.env.GOOGLE_WALLET_KEY_FILE)?.trim();
  if (!raw) return null;
  try {
    const j = JSON.parse(raw.startsWith("{") ? raw : readFileSync(raw, "utf8"));
    if (j.client_email && j.private_key) saCache = { client_email: j.client_email, private_key: j.private_key };
  } catch {
    if (!warned) console.error("google-wallet: the service account key setting is not a readable key (JSON or path to the .json file)");
    warned = true;
  }
  return saCache;
}

const issuerId = () => process.env.GOOGLE_WALLET_ISSUER_ID?.trim() ?? "";

/** True once both the issuer id and the service account key are set. */
export const googleWalletReady = () => Boolean(issuerId() && serviceAccount());

// Ids may only hold letters, digits, ".", "_" and "-" (cuid ids already do).
const classId = (merchantId: string) => `${issuerId()}.raddad_shop_${merchantId}`;
const objectId = (cardId: string) => `${issuerId()}.raddad_card_${cardId}`;

// Google fetches the logo itself, so it must be a public https address. On localhost (before the site is online)
// we fall back to the Raddad icon in the public GitHub repo, or GOOGLE_WALLET_DEFAULT_LOGO.
const isPublic = (base: string) => /^https:\/\//.test(base) && !/^https:\/\/(localhost|127\.|\[::1\])/.test(base);
const FALLBACK_LOGO = "https://raw.githubusercontent.com/8z40/raddad/main/src/app/apple-icon.png";
const logoUri = (shop: { id: string; logoAt?: Date | null }, base: string) =>
  isPublic(base)
    ? `${base}${logoPath({ id: shop.id, logoAt: shop.logoAt ?? null }) ?? "/apple-icon.png"}`
    : process.env.GOOGLE_WALLET_DEFAULT_LOGO?.trim() || FALLBACK_LOGO;

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

function signJwt(claims: object, sa: ServiceAccount) {
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64url(JSON.stringify(claims));
  const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(sa.private_key);
  return `${head}.${body}.${b64url(sig)}`;
}

/* ---------- what the card shows ---------- */

type ShopInfo = {
  id: string; shopName: string; logoAt?: Date | null; phone?: string | null; city?: string | null;
  program: { color: string; visitsRequired: number; reward: string; cardLang: string; terms?: string | null };
};
type CardInfo = { id: string; token: string; stamps: number; rewardsRedeemed?: number; customer: { name: string } };

const LABELS = {
  // "3 / 8" gets flipped to "8 / 3" in a right-to-left card, so Arabic says it in words.
  ar: {
    count: (n: number, of: number) => `${n} من ${of}`,
    headline: (reward: string, n: number) => `${reward} بعد ${n} أختام`,
    left: (n: number, reward: string) => (n === 1 ? `باقي لك ختم واحد على ${reward}` : `باقي لك ${n} أختام على ${reward}`),
    how: (n: number, reward: string) => `تاخذ ختم مع كل زيارة. بعد ${n} أختام تاخذ ${reward}، وتبدأ بطاقة جديدة.`,
    stamps: "الأختام", rewards: "مكافآت أخذتها", status: "وين وصلت", howH: "كيف تشتغل", terms: "الشروط", place: "المكان",
    ready: "مكافأتك جاهزة! ورّ البطاقة للكاشير", open: "افتح بطاقتي", call: "اتصل بالمحل", wa: "راسل المحل واتساب",
    oneLeftH: "باقي ختم واحد", oneLeft: (reward: string) => `زيارة وحدة وتاخذ ${reward}`, readyH: "مكافأتك جاهزة 🎉",
  },
  en: {
    count: (n: number, of: number) => `${n} / ${of}`,
    headline: (reward: string, n: number) => `${reward} after ${n} stamps`,
    left: (n: number, reward: string) => `${n} more stamp${n === 1 ? "" : "s"} to ${reward}`,
    how: (n: number, reward: string) => `Get a stamp on every visit. After ${n} stamps you get ${reward}, then a new card starts.`,
    stamps: "Stamps", rewards: "Rewards earned", status: "Your progress", howH: "How it works", terms: "Terms", place: "Location",
    ready: "Your reward is ready! Show this card at the counter", open: "Open my card", call: "Call the shop", wa: "WhatsApp the shop",
    oneLeftH: "One stamp to go", oneLeft: (reward: string) => `One more visit and you get ${reward}`, readyH: "Your reward is ready 🎉",
  },
};
const labelsFor = (cardLang: string) => LABELS[cardLang === "en" ? "en" : "ar"];

function loyaltyClass(shop: ShopInfo, base: string) {
  const p = shop.program;
  const l = labelsFor(p.cardLang);
  const phone = shop.phone?.replace(/[^\d+]/g, "");
  const text = [
    { id: "how", header: l.howH, body: l.how(p.visitsRequired, p.reward) },
    ...(p.terms?.trim() ? [{ id: "terms", header: l.terms, body: p.terms.trim() }] : []),
    ...(shop.city?.trim() ? [{ id: "place", header: l.place, body: shop.city.trim() }] : []),
  ];
  const links = phone
    ? [
        { id: "call", uri: `tel:${phone}`, description: l.call },
        { id: "wa", uri: `https://wa.me/${phone.replace(/\D/g, "")}`, description: l.wa },
      ]
    : [];
  return {
    id: classId(shop.id),
    issuerName: shop.shopName,
    // The big title: what the customer is collecting for (the shop name is already shown above it).
    programName: l.headline(p.reward, p.visitsRequired),
    // The shop's own logo when it uploaded one (the ?v= makes Google fetch the new one), else the Raddad mark.
    programLogo: { sourceUri: { uri: logoUri(shop, base) }, contentDescription: { defaultValue: { language: "ar", value: shop.shopName } } },
    hexBackgroundColor: p.color,
    countryCode: "OM",
    textModulesData: text,
    linksModuleData: { uris: links },
    reviewStatus: "UNDER_REVIEW",
    multipleDevicesAndHoldersAllowedStatus: "ONE_USER_ALL_DEVICES",
  };
}

/** The fields that change with every stamp: also what we PATCH after one. */
function cardFields(card: CardInfo, shop: ShopInfo, base: string) {
  const p = shop.program;
  const l = labelsFor(p.cardLang);
  const done = Math.min(card.stamps, p.visitsRequired);
  const left = p.visitsRequired - done;
  return {
    loyaltyPoints: { label: l.stamps, balance: { string: l.count(done, p.visitsRequired) } },
    secondaryLoyaltyPoints: { label: l.rewards, balance: { int: card.rewardsRedeemed ?? 0 } },
    textModulesData: [{ id: "reward", header: l.status, body: left <= 0 ? l.ready : l.left(left, p.reward) }],
    linksModuleData: { uris: [{ id: "card", uri: `${base}/c/${card.token}`, description: l.open }] },
  };
}

/** A message under the card that also pops up as a phone notification: one stamp left, or the reward is ready. */
function milestone(card: CardInfo, shop: ShopInfo) {
  const p = shop.program;
  const l = labelsFor(p.cardLang);
  const left = p.visitsRequired - Math.min(card.stamps, p.visitsRequired);
  if (left === 1) return { header: l.oneLeftH, body: l.oneLeft(p.reward) };
  if (left === 0) return { header: l.readyH, body: l.ready };
  return null;
}

function loyaltyObject(card: CardInfo, shop: ShopInfo, base: string) {
  return {
    id: objectId(card.id),
    classId: classId(shop.id),
    state: "ACTIVE",
    accountName: card.customer.name,
    accountId: card.token.slice(0, 8),
    // Same value as the card page QR, so the shop's scanner reads it exactly the same way.
    barcode: { type: "QR_CODE", value: `${base}/c/${card.token}` },
    ...cardFields(card, shop, base),
  };
}

/** The "Save to Google Wallet" link for a card. The JWT carries the class and the object, so Google creates them on save. */
export function googleSaveUrl(card: CardInfo, shop: ShopInfo, base: string) {
  const sa = serviceAccount();
  if (!sa || !issuerId()) return null;
  const jwt = signJwt({
    iss: sa.client_email,
    aud: "google",
    typ: "savetowallet",
    iat: Math.floor(Date.now() / 1000),
    origins: isPublic(base) ? [base] : [],
    payload: { loyaltyClasses: [loyaltyClass(shop, base)], loyaltyObjects: [loyaltyObject(card, shop, base)] },
  }, sa);
  return `https://pay.google.com/gp/v/save/${jwt}`;
}

/* ---------- REST API: keep saved cards up to date ---------- */

let token: { value: string; exp: number } | null = null;

async function accessToken() {
  const sa = serviceAccount();
  if (!sa) return null;
  if (token && token.exp - 60_000 > Date.now()) return token.value;
  const now = Math.floor(Date.now() / 1000);
  const assertion = signJwt({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/wallet_object.issuer",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }, sa);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!res.ok) throw new Error(`google-wallet token ${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return token.value;
}

const API = "https://walletobjects.googleapis.com/walletobjects/v1";

async function patch(path: string, body: object) {
  const t = await accessToken();
  if (!t) return;
  const res = await fetch(`${API}/${path}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  // 404 = the customer never saved the card to Google Wallet: nothing to update.
  if (!res.ok && res.status !== 404) throw new Error(`google-wallet PATCH ${path.split("/")[0]} ${res.status}`);
  return res.ok;
}

async function addMessage(objectPath: string, msg: { header: string; body: string }) {
  const t = await accessToken();
  if (!t) return;
  const res = await fetch(`${API}/${objectPath}/addMessage`, {
    method: "POST",
    headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { id: `m${Date.now()}`, header: msg.header, body: msg.body, messageType: "TEXT_AND_NOTIFY" } }),
  });
  if (!res.ok && res.status !== 404) throw new Error(`google-wallet addMessage ${res.status}`);
}

/** Push a card's current stamps to Google Wallet (call after a stamp, a redemption or an undo). Never throws. */
export async function syncGoogleCard(cardId: string, base: string, opts: { notify?: boolean } = {}) {
  if (!googleWalletReady()) return;
  try {
    const card = await db.card.findUnique({
      where: { id: cardId },
      select: { id: true, token: true, stamps: true, rewardsRedeemed: true, customer: { select: { name: true } }, merchant: { select: { id: true, shopName: true, logoAt: true, program: true } } },
    });
    if (!card?.merchant.program) return;
    const shop = { id: card.merchant.id, shopName: card.merchant.shopName, program: card.merchant.program };
    const path = `loyaltyObject/${encodeURIComponent(objectId(card.id))}`;
    const saved = await patch(path, cardFields(card, shop, base));
    // Only when the count moved up into a milestone: an undo back to "one left" stays quiet.
    const msg = saved && opts.notify ? milestone(card, shop) : null;
    if (msg) await addMessage(path, msg);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
  }
}

/** Update a shop's card design (name, colour) after the owner changes it. Never throws. */
export async function syncGoogleShop(merchantId: string, base: string) {
  if (!googleWalletReady()) return;
  try {
    const m = await db.merchant.findUnique({ where: { id: merchantId }, select: { id: true, shopName: true, logoAt: true, phone: true, city: true, program: true } });
    if (!m?.program) return;
    const { id: _id, ...fields } = loyaltyClass({ ...m, program: m.program }, base);
    // reviewStatus must be resent on every class update.
    await patch(`loyaltyClass/${encodeURIComponent(classId(m.id))}`, fields);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
  }
}

/** A customer deleted their card: mark the Google Wallet copy inactive. Never throws. */
export async function retireGoogleCard(cardId: string) {
  if (!googleWalletReady()) return;
  try {
    await patch(`loyaltyObject/${encodeURIComponent(objectId(cardId))}`, { state: "INACTIVE" });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
  }
}
