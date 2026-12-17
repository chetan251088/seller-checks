import "server-only";
import { csvCell } from "./csv";
import { sql } from "./db";
import { TOOLS, type Tier } from "./tools";

export type ToolStats = {
  tool: string;
  label: string;
  page_views: number;
  unique_visitors: number;
  calculator_runs: number;
  waitlist_signups: number;
  tier_clicks: Record<Tier, number>;
  paid_tier_clicks: number;
  rates: {
    calculator_per_view: number | null;
    signup_per_view: number | null;
    signup_per_calculator: number | null;
    paid_click_per_view: number | null;
  };
};

export type StatsPayload = {
  generated_at: string;
  totals: {
    page_views: number;
    unique_visitors: number;
    calculator_runs: number;
    waitlist_signups: number;
    paid_tier_clicks: number;
  };
  tools: ToolStats[];
  recent_events: Array<{
    id: number;
    tool: string;
    event_type: string;
    tier: string | null;
    lang: string | null;
    utm_source: string | null;
    referrer: string | null;
    created_at: string;
  }>;
  recent_signups: Array<{
    id: number;
    tool: string;
    email: string;
    selected_tier: string | null;
    lang: string | null;
    utm_source: string | null;
    created_at: string;
    updated_at: string;
  }>;
};

function num(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? String(value ?? "") : date.toISOString();
}

function rate(part: number, whole: number): number | null {
  if (whole <= 0) return null;
  return Math.round((part / whole) * 1000) / 10;
}

function emptyTool(tool: (typeof TOOLS)[number]): ToolStats {
  return {
    tool: tool.id,
    label: tool.label,
    page_views: 0,
    unique_visitors: 0,
    calculator_runs: 0,
    waitlist_signups: 0,
    tier_clicks: { free: 0, starter: 0, pro: 0 },
    paid_tier_clicks: 0,
    rates: {
      calculator_per_view: null,
      signup_per_view: null,
      signup_per_calculator: null,
      paid_click_per_view: null,
    },
  };
}

export async function loadStats(): Promise<StatsPayload> {
  const byTool = new Map(TOOLS.map((tool) => [tool.id, emptyTool(tool)]));
  const eventRows = await sql<{ tool: string; event_type: string; tier: string; n: unknown }>(
    `select tool, event_type, coalesce(tier, '') as tier, count(*)::int as n
     from events
     group by tool, event_type, coalesce(tier, '')`,
  );
  for (const row of eventRows) {
    const tool = byTool.get(row.tool as (typeof TOOLS)[number]["id"]);
    if (!tool) continue;
    const count = num(row.n);
    if (row.event_type === "page_view") tool.page_views += count;
    if (row.event_type === "calculator_run") tool.calculator_runs += count;
    if (row.event_type === "tier_click" && (row.tier === "free" || row.tier === "starter" || row.tier === "pro")) {
      tool.tier_clicks[row.tier] += count;
    }
  }
  const uniqueRows = await sql<{ tool: string; n: unknown }>(
    `select tool, count(distinct session_id)::int as n
     from events
     where event_type = 'page_view' and coalesce(session_id, '') <> ''
     group by tool`,
  );
  for (const row of uniqueRows) {
    const tool = byTool.get(row.tool as (typeof TOOLS)[number]["id"]);
    if (tool) tool.unique_visitors = num(row.n);
  }
  const signupRows = await sql<{ tool: string; n: unknown }>(
    "select tool, count(*)::int as n from waitlist group by tool",
  );
  for (const row of signupRows) {
    const tool = byTool.get(row.tool as (typeof TOOLS)[number]["id"]);
    if (tool) tool.waitlist_signups = num(row.n);
  }
  const tools = TOOLS.map((tool) => {
    const stats = byTool.get(tool.id)!;
    stats.paid_tier_clicks = stats.tier_clicks.starter + stats.tier_clicks.pro;
    stats.rates = {
      calculator_per_view: rate(stats.calculator_runs, stats.page_views),
      signup_per_view: rate(stats.waitlist_signups, stats.page_views),
      signup_per_calculator: rate(stats.waitlist_signups, stats.calculator_runs),
      paid_click_per_view: rate(stats.paid_tier_clicks, stats.page_views),
    };
    return stats;
  });
  const totalUnique = await sql<{ n: unknown }>(
    `select count(distinct session_id)::int as n
     from events
     where event_type = 'page_view' and coalesce(session_id, '') <> ''`,
  );
  const recentEvents = await sql<Record<string, unknown>>(
    `select id, tool, event_type, tier, lang, utm_source, referrer, created_at
     from events
     order by created_at desc, id desc
     limit 25`,
  );
  const recentSignups = await sql<Record<string, unknown>>(
    `select id, tool, email, selected_tier, lang, utm_source, created_at, updated_at
     from waitlist
     order by updated_at desc, id desc
     limit 20`,
  );
  return {
    generated_at: new Date().toISOString(),
    totals: {
      page_views: tools.reduce((sum, tool) => sum + tool.page_views, 0),
      unique_visitors: num(totalUnique[0]?.n),
      calculator_runs: tools.reduce((sum, tool) => sum + tool.calculator_runs, 0),
      waitlist_signups: tools.reduce((sum, tool) => sum + tool.waitlist_signups, 0),
      paid_tier_clicks: tools.reduce((sum, tool) => sum + tool.paid_tier_clicks, 0),
    },
    tools,
    recent_events: recentEvents.map((row) => ({
      id: num(row.id),
      tool: String(row.tool),
      event_type: String(row.event_type),
      tier: row.tier ? String(row.tier) : null,
      lang: row.lang ? String(row.lang) : null,
      utm_source: row.utm_source ? String(row.utm_source) : null,
      referrer: row.referrer ? String(row.referrer) : null,
      created_at: iso(row.created_at),
    })),
    recent_signups: recentSignups.map((row) => ({
      id: num(row.id),
      tool: String(row.tool),
      email: String(row.email),
      selected_tier: row.selected_tier ? String(row.selected_tier) : null,
      lang: row.lang ? String(row.lang) : null,
      utm_source: row.utm_source ? String(row.utm_source) : null,
      created_at: iso(row.created_at),
      updated_at: iso(row.updated_at),
    })),
  };
}

export async function waitlistCsv(): Promise<string> {
  const rows = await sql<Record<string, unknown>>(
    `select email, tool, selected_tier, lang, utm_source, created_at, summary_json
     from waitlist
     order by created_at asc, id asc`,
  );
  const header = ["email", "tool", "selected_tier", "lang", "utm_source", "created_at", "summary_json"];
  const lines = [header.join(",")];
  for (const row of rows) {
    lines.push(
      [
        csvCell(String(row.email ?? "")),
        csvCell(String(row.tool ?? "")),
        csvCell(row.selected_tier ? String(row.selected_tier) : ""),
        csvCell(row.lang ? String(row.lang) : ""),
        csvCell(row.utm_source ? String(row.utm_source) : ""),
        csvCell(iso(row.created_at)),
        csvCell(row.summary_json ? String(row.summary_json) : ""),
      ].join(","),
    );
  }
  return `\uFEFF${lines.join("\n")}\n`;
}
