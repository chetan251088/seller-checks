"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toolLabel } from "@/lib/tools";
import { ThemeToggle } from "./theme";

type TierClicks = { free: number; starter: number; pro: number };
type ToolStats = {
  tool: string;
  label: string;
  page_views: number;
  unique_visitors: number;
  calculator_runs: number;
  waitlist_signups: number;
  tier_clicks: TierClicks;
  paid_tier_clicks: number;
  rates: {
    calculator_per_view: number | null;
    signup_per_view: number | null;
    signup_per_calculator: number | null;
    paid_click_per_view: number | null;
  };
};
type Stats = {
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
    created_at: string;
  }>;
  recent_signups: Array<{
    id: number;
    email: string;
    tool: string;
    selected_tier: string | null;
    lang: string | null;
    utm_source: string | null;
    created_at: string;
  }>;
};

const EVENT_LABEL: Record<string, string> = {
  page_view: "Page view",
  calculator_run: "Calculator run",
  tier_click: "Tier click",
};

function percent(value: number | null): string {
  if (value === null) return "—";
  return `${value.toFixed(1)}%`;
}

function when(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

export function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [phase, setPhase] = useState<"loading" | "login" | "unconfigured" | "ready">("loading");
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [updated, setUpdated] = useState("");
  const [stale, setStale] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch("/api/admin/stats", { cache: "no-store" });
    if (response.status === 401) {
      setStats(null);
      setPhase("login");
      return;
    }
    if (response.status === 503) {
      setStats(null);
      setPhase("unconfigured");
      return;
    }
    if (!response.ok) {
      setStale(true);
      setPhase((current) => (current === "ready" ? "ready" : "login"));
      return;
    }
    const body = (await response.json()) as Stats;
    setStats(body);
    setPhase("ready");
    setStale(false);
    setUpdated(new Date().toLocaleTimeString());
  }, []);

  useEffect(() => {
    void load().catch(() => setPhase("login"));
  }, [load]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) void load().catch(() => setStale(true));
    }, 10000);
    return () => window.clearInterval(id);
  }, [load]);

  async function login(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    });
    setToken("");
    if (response.status === 503) {
      setPhase("unconfigured");
      return;
    }
    if (response.status === 429) {
      setMessage("Too many attempts. Wait a few minutes and try again.");
      return;
    }
    if (!response.ok) {
      setMessage("That token isn’t valid.");
      return;
    }
    await load();
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setStats(null);
    setPhase("login");
  }

  return (
    <div className="wrap">
      <header className="top">
        <div className="brand">Seller checks · admin</div>
        <div className="top-actions">
          <ThemeToggle />
          {phase === "ready" ? (
            <button className="text-btn" type="button" onClick={() => void logout()}>Log out</button>
          ) : null}
        </div>
      </header>
      {phase === "loading" ? <p className="sub">Loading the dashboard…</p> : null}
      {phase === "unconfigured" ? (
        <div className="card">
          <h1>Admin access is not configured</h1>
          <p>The server has no admin token yet, so these numbers stay locked.</p>
        </div>
      ) : null}
      {phase === "login" ? (
        <div className="card" style={{ maxWidth: 460 }}>
          <h1 style={{ fontSize: 28, marginTop: 0 }}>Open the dashboard</h1>
          <p className="sub">Enter the admin token. Waitlist emails stay on this page.</p>
          <form onSubmit={(event) => void login(event)}>
            <label htmlFor="admin-token">Admin token</label>
            <input
              id="admin-token"
              type="password"
              name="admin-token"
              autoComplete="off"
              value={token}
              onChange={(event) => setToken(event.target.value)}
            />
            <div className="actions">
              <button className="btn" type="submit">Open dashboard</button>
            </div>
            {message ? <p className="note" role="status">{message}</p> : null}
          </form>
        </div>
      ) : null}
      {phase === "ready" && stats ? (
        <>
          <div className="live">
            <span>{stale ? "Showing the last successful refresh." : "Live · refreshes every 10 seconds."} Updated {updated}.</span>
            <button className="text-btn" type="button" onClick={() => void load()}>Refresh now</button>
          </div>
          <div className="card" style={{ marginTop: 14 }}>
            <div className="stat"><span>Page views</span><b>{stats.totals.page_views}</b></div>
            <div className="stat"><span>Unique visitors</span><b>{stats.totals.unique_visitors}</b></div>
            <div className="stat"><span>Calculator runs</span><b>{stats.totals.calculator_runs}</b></div>
            <div className="stat"><span>Waitlist sign-ups</span><b>{stats.totals.waitlist_signups}</b></div>
            <div className="stat"><span>Paid-tier clicks</span><b>{stats.totals.paid_tier_clicks}</b></div>
            <p className="note">Signup rate is waitlist sign-ups divided by page views. Paid clicks are Starter and Pro. Unique visitors are distinct browser sessions across all three tools.</p>
          </div>
          <div className="compare" style={{ marginTop: 14 }}>
            {stats.tools.map((tool) => (
              <article className="card" key={tool.tool}>
                <h2 style={{ marginTop: 0 }}>{tool.label}</h2>
                <div className="stat"><span>Page views</span><b>{tool.page_views}</b></div>
                <div className="stat"><span>Unique visitors</span><b>{tool.unique_visitors}</b></div>
                <div className="stat"><span>Calculator runs</span><b>{tool.calculator_runs}</b></div>
                <div className="stat"><span>Waitlist sign-ups</span><b>{tool.waitlist_signups}</b></div>
                <div className="stat"><span>Free clicks</span><b>{tool.tier_clicks.free}</b></div>
                <div className="stat"><span>Starter clicks</span><b>{tool.tier_clicks.starter}</b></div>
                <div className="stat"><span>Pro clicks</span><b>{tool.tier_clicks.pro}</b></div>
                <div className="stat"><span>Runs / views</span><b>{percent(tool.rates.calculator_per_view)}</b></div>
                <div className="stat"><span>Sign-ups / views</span><b>{percent(tool.rates.signup_per_view)}</b></div>
                <div className="stat"><span>Sign-ups / runs</span><b>{percent(tool.rates.signup_per_calculator)}</b></div>
                <div className="stat"><span>Paid clicks / views</span><b>{percent(tool.rates.paid_click_per_view)}</b></div>
              </article>
            ))}
          </div>
          <div className="tool" style={{ marginTop: 14 }}>
            <section className="card">
              <h2 style={{ marginTop: 0 }}>Recent activity</h2>
              {stats.recent_events.length === 0 ? <p className="sub">No activity yet.</p> : (
                <ul className="feed">
                  {stats.recent_events.map((event) => (
                    <li key={event.id}>
                      <span className="when">{when(event.created_at)}</span>
                      <span>
                        {toolLabel(event.tool)} · {EVENT_LABEL[event.event_type] ?? event.event_type}
                        {event.tier ? ` · ${event.tier}` : ""}
                        {event.lang ? ` · ${event.lang}` : ""}
                        {event.utm_source ? ` · ${event.utm_source}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="card">
              <h2 style={{ marginTop: 0 }}>Recent sign-ups</h2>
              <p className="note" style={{ marginTop: 0 }}>
                <a href="/api/admin/waitlist.csv">Download CSV</a>
              </p>
              {stats.recent_signups.length === 0 ? <p className="sub">No sign-ups yet.</p> : (
                <ul className="feed">
                  {stats.recent_signups.map((signup) => (
                    <li key={signup.id}>
                      <span className="when">{when(signup.created_at)}</span>
                      <span className="email">{signup.email}</span>
                      <span>
                        {toolLabel(signup.tool)}
                        {signup.selected_tier ? ` · ${signup.selected_tier}` : ""}
                        {signup.lang ? ` · ${signup.lang}` : ""}
                        {signup.utm_source ? ` · ${signup.utm_source}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
          <p className="note">The JSON API is <code>/api/admin/stats</code>. Send the token as <code>Authorization: Bearer</code> or sign in here.</p>
        </>
      ) : null}
    </div>
  );
}
