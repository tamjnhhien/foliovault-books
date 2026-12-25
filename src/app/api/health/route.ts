import { db } from "@/server/db";

export const dynamic = "force-dynamic";

/** For container health checks. Open without APP_PASSWORD, so it says nothing else. */
export async function GET() {
  try {
    await db().$queryRaw`SELECT 1`;
    return Response.json({ status: "ok" });
  } catch (e) {
    console.error("Health check failed:", e);
    return Response.json({ status: "unavailable" }, { status: 503 });
  }
}
