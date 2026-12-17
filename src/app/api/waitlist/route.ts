import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { jsonError } from "@/lib/guard";
import { asObject, clientKey, clip, csrfOk, HttpError, normalizeEmail, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/rate";
import { isTier, isToolId } from "@/lib/tools";
import { notifyAlert } from "@/lib/webhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function summaryJson(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "invalid_summary");
  }
  const text = JSON.stringify(value);
  if (text.length > 8000) throw new HttpError(400, "invalid_summary");
  return text;
}

export async function POST(req: Request) {
  try {
    if (!csrfOk(req)) return jsonError(403, "forbidden");
    if (!rateLimit(`waitlist:${clientKey(req)}`, 20, 60 * 60 * 1000)) return jsonError(429, "rate_limited");
    const body = asObject(await readJson(req, 16_000));
    const tool = clip(body.tool, 80);
    if (!tool || !isToolId(tool)) return jsonError(400, "invalid_tool");
    const email = normalizeEmail(body.email);
    if (!email) return jsonError(400, "invalid_email");
    const tierRaw = clip(body.selected_tier, 20);
    if (tierRaw && !isTier(tierRaw)) return jsonError(400, "invalid_tier");
    const tier = tierRaw && isTier(tierRaw) ? tierRaw : null;
    const langRaw = clip(body.lang, 8);
    const lang = langRaw === "en" || langRaw === "sv" ? langRaw : null;
    const utmSource = clip(body.utm_source, 120);
    const summary = summaryJson(body.summary_json);
    const inserted = await sql<{ id: number }>(
      `insert into waitlist (tool, email, selected_tier, lang, utm_source, summary_json)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (tool, email) do nothing
       returning id`,
      [tool, email, tier, lang, utmSource, summary],
    );
    const created = inserted.length > 0;
    if (!created) {
      await sql(
        `update waitlist
         set selected_tier = $3, lang = $4, utm_source = $5, summary_json = $6, updated_at = now()
         where tool = $1 and email = $2`,
        [tool, email, tier, lang, utmSource, summary],
      );
    } else {
      notifyAlert({
        type: "waitlist",
        tool,
        tier,
        lang,
        utm_source: utmSource,
        email,
        created_at: new Date().toISOString(),
      });
    }
    return NextResponse.json({ ok: true, created }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.code);
    console.error("waitlist failed");
    return jsonError(500, "server_error");
  }
}
