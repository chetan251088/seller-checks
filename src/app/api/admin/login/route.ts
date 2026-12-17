import { NextResponse } from "next/server";
import { adminToken, createSession, requestIsSecure, sessionCookie, tokenMatches } from "@/lib/admin";
import { jsonError } from "@/lib/guard";
import { asObject, clientKey, csrfOk, HttpError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/rate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    if (!csrfOk(req)) return jsonError(403, "forbidden");
    if (!rateLimit(`admin-login:${clientKey(req)}`, 8, 10 * 60 * 1000)) return jsonError(429, "rate_limited");
    const expected = adminToken();
    if (!expected) return jsonError(503, "admin_not_configured");
    const body = asObject(await readJson(req, 4_000));
    const presented = typeof body.token === "string" ? body.token.trim() : "";
    if (!tokenMatches(presented, expected)) return jsonError(401, "unauthorized");
    const id = await createSession();
    const response = NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
    response.headers.append("set-cookie", sessionCookie(id, requestIsSecure(req)));
    return response;
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.code);
    console.error("admin login failed");
    return jsonError(500, "server_error");
  }
}
