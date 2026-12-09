import { db } from "@/lib/db";

// Shop logos (PNG). Public: they show on customer cards and Google Wallet passes.
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: RouteContext<"/api/logo/[id]">) {
  const { id } = await params;
  if (!/^[\w-]{10,40}$/.test(id)) return new Response("Not found", { status: 404 });
  const logo = await db.shopLogo.findUnique({ where: { merchantId: id }, select: { data: true } });
  if (!logo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(logo.data), {
    headers: {
      "Content-Type": "image/png",
      // The URL carries ?v=<upload time>, so a new upload gets a new URL.
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
