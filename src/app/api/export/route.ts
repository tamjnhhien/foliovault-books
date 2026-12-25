import type { NextRequest } from "next/server";
import { toCsv, toJson } from "@/lib/transfer";
import { loadExport } from "@/server/transfer";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const format = request.nextUrl.searchParams.get("format") ?? "json";
  if (format !== "json" && format !== "csv") {
    return Response.json({ error: "format must be json or csv" }, { status: 400 });
  }
  const { books, shelves } = await loadExport();
  const now = new Date().toISOString();
  const body = format === "json" ? toJson(books, shelves, now) : toCsv(books);
  return new Response(body, {
    headers: {
      "Content-Type": format === "json" ? "application/json; charset=utf-8" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="foliovault-${now.slice(0, 10)}.${format}"`,
      "Cache-Control": "no-store",
    },
  });
}
