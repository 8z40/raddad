// Gate for the platform admin panel (/admin), checked before anything renders.
//
// Anyone who is not a platform admin (Merchant.isPlatformAdmin) gets the ordinary 404 page, so the panel's existence isn't
// advertised. Doing it here, rather than only by throwing notFound() from the admin layout and
// pages, also avoids a React dev-mode error ("cannot have a negative time stamp") that appeared
// when those components threw during a client-side navigation, e.g. after a session ended.
// The pages and server actions still call requireAdmin() themselves: this is the first line, not the only one.
import { NextResponse, type NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";

const COOKIE = "raddad_session"; // same cookie as src/lib/auth.ts

async function isAdminRequest(req: NextRequest) {
  const token = req.cookies.get(COOKIE)?.value;
  if (!token) return false;
  const s = await db.session.findUnique({
    where: { tokenHash: createHash("sha256").update(token).digest("hex") },
    select: { expiresAt: true, staffId: true, merchant: { select: { isPlatformAdmin: true } } },
  });
  return !!s && !s.staffId && s.expiresAt > new Date() && s.merchant.isPlatformAdmin;
}

export async function proxy(req: NextRequest) {
  if (await isAdminRequest(req)) return NextResponse.next();
  // A path no route matches: Next renders its normal 404 with a 404 status.
  return NextResponse.rewrite(new URL("/_not-found-admin", req.url));
}

export const config = { matcher: ["/admin", "/admin/:path*"] };
