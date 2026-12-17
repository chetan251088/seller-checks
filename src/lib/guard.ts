import "server-only";
import { NextResponse } from "next/server";
import { adminAccess } from "./admin";

const noStore = { "cache-control": "no-store" };

export async function adminGuard(req: Request): Promise<NextResponse | null> {
  const access = await adminAccess(req);
  if (access === "ok") return null;
  if (access === "unconfigured") {
    return NextResponse.json({ error: "admin_not_configured" }, { status: 503, headers: noStore });
  }
  return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
}

export function jsonError(status: number, error: string): NextResponse {
  return NextResponse.json({ error }, { status, headers: noStore });
}
