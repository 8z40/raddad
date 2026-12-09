import { db } from "@/lib/db";
import { baseUrl } from "@/lib/url";
import { googleSaveUrl, googleWalletReady } from "@/lib/google-wallet";

// "Add to Google Wallet" button on the customer card page: send the customer to Google's save page.
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: RouteContext<"/api/wallet/google/[token]">) {
  const { token } = await params;
  if (!googleWalletReady() || !/^[\w-]{8,64}$/.test(token)) return new Response("Not found", { status: 404 });
  const card = await db.card.findUnique({
    where: { token },
    select: { id: true, token: true, stamps: true, customer: { select: { name: true } }, merchant: { select: { id: true, shopName: true, logoAt: true, program: true } } },
  });
  if (!card?.merchant.program) return new Response("Not found", { status: 404 });
  const url = googleSaveUrl(card, { id: card.merchant.id, shopName: card.merchant.shopName, logoAt: card.merchant.logoAt, program: card.merchant.program }, await baseUrl());
  if (!url) return new Response("Not found", { status: 404 });
  return Response.redirect(url, 302);
}
