import { NextResponse } from "next/server";
import { adminGuard, jsonError } from "@/lib/guard";
import { waitlistCsv } from "@/lib/stats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  try {
    const csv = await waitlistCsv();
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="waitlist.csv"',
        "cache-control": "no-store",
      },
    });
  } catch {
    console.error("csv failed");
    return jsonError(500, "server_error");
  }
}
