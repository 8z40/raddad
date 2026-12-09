import { db } from "@/lib/db";
import { allow } from "@/lib/rate-limit";

// "Contact me" form on the marketing site (a different origin from the app).
// The site posts JSON as text/plain so the browser sends no preflight; OPTIONS is still answered.
export const dynamic = "force-dynamic";

const DEV_SITES = ["http://localhost:8766", "http://127.0.0.1:8766"];

/** Site origins allowed to post here. SITE_ORIGINS = comma-separated, e.g. https://example.com,https://www.example.com */
function allowedOrigin(origin: string | null) {
  if (!origin) return null;
  const list = (process.env.SITE_ORIGINS ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
  if (process.env.NODE_ENV !== "production") {
    list.push(...DEV_SITES);
    // A phone on the same Wi-Fi opens the site by this computer's private network address.
    if (/^http:\/\/(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)[\d.]+:8766$/.test(origin)) return origin;
  }
  return list.includes(origin) ? origin : null;
}

const cors = (origin: string | null): HeadersInit =>
  origin ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" } : { Vary: "Origin" };

const reply = (origin: string | null, status: number, body: object) => Response.json(body, { status, headers: cors(origin) });

export function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: cors(allowedOrigin(req.headers.get("origin"))) });
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

export async function POST(req: Request) {
  const origin = allowedOrigin(req.headers.get("origin"));
  if (!origin) return reply(null, 403, { ok: false, error: "origin" });

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 4000) return reply(origin, 413, { ok: false, error: "size" });
    body = JSON.parse(raw);
  } catch {
    return reply(origin, 400, { ok: false, error: "json" });
  }

  // Honeypot: a hidden field people never see. Bots that fill it get a quiet "ok" and nothing is saved.
  if (text(body.website, 200)) return reply(origin, 200, { ok: true });

  const name = text(body.name, 80);
  const shopName = text(body.shopName, 80);
  const phone = text(body.phone, 30).replace(/[^\d+]/g, "");
  const digits = phone.replace(/\D/g, "");
  if (!name || !shopName || digits.length < 8 || digits.length > 15) return reply(origin, 422, { ok: false, error: "fields" });

  if (!(await allow("lead", 5, 60 * 60_000))) return reply(origin, 429, { ok: false, error: "slow" });

  await db.lead.create({
    data: {
      name, shopName, phone,
      kind: text(body.kind, 40) || null,
      city: text(body.city, 40) || null,
      lang: body.lang === "en" ? "en" : "ar",
    },
  });
  return reply(origin, 201, { ok: true });
}
