import { randomBytes } from "node:crypto";

/** Omani mobile: 8 digits starting with 7 or 9. Returns +968XXXXXXXX or null. */
export function normalizeOmanPhone(raw: string): string | null {
  const d = raw.replace(/[^\d٠-٩]/g, "").replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)));
  const local = d.startsWith("00968") ? d.slice(5) : d.startsWith("968") && d.length === 11 ? d.slice(3) : d;
  return /^[79]\d{7}$/.test(local) ? `+968${local}` : null;
}

/** Opaque card token printed in the QR code. Never the phone number. */
export const newCardToken = () => randomBytes(12).toString("base64url");

export function slugify(name: string) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9؀-ۿ]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return `${base || "shop"}-${randomBytes(3).toString("hex")}`;
}

export const isHex = (s: string) => /^#[0-9a-fA-F]{6}$/.test(s);

/** Bump when the consent wording on the join page changes; stored with each customer. */
export const CONSENT_VERSION = "2026-12-v1";
