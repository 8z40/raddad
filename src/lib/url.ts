import "server-only";
import { headers } from "next/headers";
import QRCode from "qrcode";

/** Public base URL. Set APP_URL in production; locally it follows the request host. */
export async function baseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  // In production, QR codes on printed posters must never depend on request headers.
  if (process.env.NODE_ENV === "production") throw new Error("APP_URL must be set in production");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  // Dev on this computer or from a phone on the same Wi-Fi (a private network address) is plain http.
  const local = host.startsWith("localhost") || host.startsWith("127.") || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
  const proto = h.get("x-forwarded-proto") ?? (local ? "http" : "https");
  return `${proto}://${host}`;
}

/** QR code as an inline SVG string (generated from our own URLs only). */
export const qrSvg = (text: string, dark = "#1d2414") =>
  QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark, light: "#ffffff" } });

/** A page of the marketing site (terms, privacy...), from the first SITE_ORIGINS entry; null when unset. */
export const sitePage = (path: string) => {
  const origin = (process.env.SITE_ORIGINS ?? "").split(",")[0]?.trim().replace(/\/$/, "");
  return origin ? `${origin}/${path.replace(/^\//, "")}` : null;
};
