import { db } from "@/lib/db";

// Load balancer health check: 200 when the app can reach the database, 503 otherwise.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
