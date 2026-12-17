import { NextResponse } from "next/server";
import { adminGuard, jsonError } from "@/lib/guard";
import { loadStats } from "@/lib/stats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await adminGuard(req);
  if (denied) return denied;
  try {
    const stats = await loadStats();
    return NextResponse.json(stats, { headers: { "cache-control": "no-store" } });
  } catch {
    console.error("stats failed");
    return jsonError(500, "server_error");
  }
}
