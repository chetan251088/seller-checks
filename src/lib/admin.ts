import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

const COOKIE = "sc_admin";
const MAX_AGE = 60 * 60 * 12;

export function adminToken(): string {
  return process.env.ADMIN_STATS_TOKEN?.trim() ?? "";
}

export function tokenMatches(presented: string, expected: string): boolean {
  if (!presented || !expected) return false;
  const left = createHash("sha256").update(presented).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

export function readCookie(req: Request, name: string): string | null {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName === name) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return rest.join("=");
      }
    }
  }
  return null;
}

function hashSession(id: string): string {
  return createHash("sha256").update(id).digest("hex");
}

export async function sessionValid(raw: string | null): Promise<boolean> {
  if (!raw || raw.length < 32) return false;
  const rows = await sql<{ ok: number }>(
    "select 1 as ok from admin_sessions where id = $1 and expires_at > now()",
    [hashSession(raw)],
  );
  return rows.length > 0;
}

export async function createSession(): Promise<string> {
  const id = randomBytes(32).toString("hex");
  await sql("insert into admin_sessions (id, expires_at) values ($1, now() + interval '12 hours')", [
    hashSession(id),
  ]);
  await sql("delete from admin_sessions where expires_at <= now()");
  return id;
}

export async function destroySession(raw: string | null): Promise<void> {
  if (!raw) return;
  await sql("delete from admin_sessions where id = $1", [hashSession(raw)]);
}

export function requestIsSecure(req: Request): boolean {
  const forwarded = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwarded === "https") return true;
  if (forwarded === "http") return false;
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function sessionCookie(id: string, secure: boolean): string {
  const parts = [`${COOKIE}=${id}`, "HttpOnly", "SameSite=Lax", "Path=/", `Max-Age=${MAX_AGE}`];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookie(secure: boolean): string {
  const parts = [`${COOKIE}=`, "HttpOnly", "SameSite=Lax", "Path=/", "Max-Age=0"];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export async function adminAccess(req: Request): Promise<"ok" | "unconfigured" | "unauthorized"> {
  const expected = adminToken();
  if (!expected) return "unconfigured";
  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header);
  if (match && tokenMatches(match[1], expected)) return "ok";
  if (await sessionValid(readCookie(req, COOKIE))) return "ok";
  return "unauthorized";
}

export function adminCookieName(): string {
  return COOKIE;
}
