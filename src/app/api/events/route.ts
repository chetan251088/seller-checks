import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { asObject, clientKey, clip, csrfOk, httpReferrer, HttpError, readJson, sessionId } from "@/lib/http";
import { rateLimit } from "@/lib/rate";
import { isTier, isToolId } from "@/lib/tools";
import { notifyAlert } from "@/lib/webhook";
import { jsonError } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EVENTS = new Set(["page_view", "calculator_run", "tier_click"]);

export async function POST(req: Request) {
  try {
    if (!csrfOk(req)) return jsonError(403, "forbidden");
    if (!rateLimit(`events:${clientKey(req)}`, 60, 10 * 60 * 1000)) return jsonError(429, "rate_limited");
    const body = asObject(await readJson(req, 8_000));
    const tool = clip(body.tool, 80);
    const eventType = clip(body.event_type, 40);
    if (!tool || !isToolId(tool) || !eventType || !EVENTS.has(eventType)) return jsonError(400, "invalid_event");
    const tierRaw = clip(body.tier, 20);
    if (eventType === "tier_click" && (!tierRaw || !isTier(tierRaw))) return jsonError(400, "invalid_tier");
    if (tierRaw && !isTier(tierRaw)) return jsonError(400, "invalid_tier");
    const langRaw = clip(body.lang, 8);
    const lang = langRaw === "en" || langRaw === "sv" ? langRaw : null;
    const tier = tierRaw && isTier(tierRaw) ? tierRaw : null;
    const utmSource = clip(body.utm_source, 120);
    const utmMedium = clip(body.utm_medium, 120);
    const utmCampaign = clip(body.utm_campaign, 120);
    await sql(
      `insert into events (tool, event_type, tier, lang, utm_source, utm_medium, utm_campaign, referrer, session_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        tool,
        eventType,
        tier,
        lang,
        utmSource,
        utmMedium,
        utmCampaign,
        httpReferrer(body.referrer),
        sessionId(body.session_id),
      ],
    );
    if (eventType === "tier_click") {
      notifyAlert({
        type: "tier_click",
        tool,
        tier,
        lang,
        utm_source: utmSource,
        created_at: new Date().toISOString(),
      });
    }
    return NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.code);
    console.error("event failed");
    return jsonError(500, "server_error");
  }
}
