export class HttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export async function readJson(req: Request, max = 20_000): Promise<unknown> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > max) throw new HttpError(413, "payload_too_large");
  const text = await req.text();
  if (text.length > max) throw new HttpError(413, "payload_too_large");
  if (!text.trim()) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new HttpError(400, "invalid_json");
  }
}

export function asObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "invalid_json");
  }
  return value as Record<string, unknown>;
}

export function clip(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

export function clientKey(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim().slice(0, 80) || "unknown";
  return req.headers.get("x-real-ip")?.trim().slice(0, 80) || "local";
}

export function csrfOk(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (!site) return true;
  return site === "same-origin" || site === "none";
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length < 3 || email.length > 254) return null;
  if (email.includes(",") || email.includes(";") || email.includes("<") || email.includes(">")) return null;
  if (!EMAIL.test(email)) return null;
  return email;
}

export function httpReferrer(value: unknown): string | null {
  const referrer = clip(value, 500);
  if (!referrer) return null;
  try {
    const url = new URL(referrer);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href.slice(0, 500);
  } catch {
    return null;
  }
}

export function sessionId(value: unknown): string | null {
  const id = clip(value, 80);
  if (!id) return null;
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(id)) return null;
  return id;
}
