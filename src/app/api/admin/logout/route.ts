import { NextResponse } from "next/server";
import { adminCookieName, clearSessionCookie, destroySession, readCookie, requestIsSecure } from "@/lib/admin";
import { jsonError } from "@/lib/guard";
import { csrfOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!csrfOk(req)) return jsonError(403, "forbidden");
  try {
    await destroySession(readCookie(req, adminCookieName()));
  } catch {
    console.error("admin logout failed");
  }
  const response = NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  response.headers.append("set-cookie", clearSessionCookie(requestIsSecure(req)));
  return response;
}
