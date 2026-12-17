"use client";

import { useCallback, useEffect, useRef } from "react";

const UTM = ["utm_source", "utm_medium", "utm_campaign"] as const;

function sessionId(): string {
  const memory = globalThis as unknown as { scMemoryId?: string };
  try {
    const key = "sc_sid";
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const created = crypto.randomUUID();
    localStorage.setItem(key, created);
    return created;
  } catch {
    memory.scMemoryId ??= crypto.randomUUID();
    return memory.scMemoryId;
  }
}

function campaign(): Record<(typeof UTM)[number], string> {
  const empty = { utm_source: "", utm_medium: "", utm_campaign: "" };
  try {
    const stored = JSON.parse(sessionStorage.getItem("sc_utm") || "{}") as Record<string, string>;
    const params = new URLSearchParams(window.location.search);
    let changed = false;
    for (const key of UTM) {
      const value = params.get(key)?.trim();
      if (value) {
        stored[key] = value.slice(0, 120);
        changed = true;
      }
    }
    if (changed) sessionStorage.setItem("sc_utm", JSON.stringify(stored));
    return {
      utm_source: stored.utm_source ?? "",
      utm_medium: stored.utm_medium ?? "",
      utm_campaign: stored.utm_campaign ?? "",
    };
  } catch {
    return empty;
  }
}

export async function sendEvent(input: {
  tool: string;
  event_type: "page_view" | "calculator_run" | "tier_click";
  lang: string;
  tier?: string;
}) {
  try {
    await fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        tool: input.tool,
        event_type: input.event_type,
        tier: input.tier,
        lang: input.lang,
        referrer: document.referrer || "",
        session_id: sessionId(),
        ...campaign(),
      }),
    });
  } catch {
    // Tracking should never block the calculator.
  }
}

export function utmSource(): string {
  return campaign().utm_source;
}

export function usePageView(tool: string, lang: string) {
  const langRef = useRef(lang);
  langRef.current = lang;
  useEffect(() => {
    const key = `sc_pv_${tool}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Send once even if storage is blocked; the ref below still guards strict mode.
    }
    void sendEvent({ tool, event_type: "page_view", lang: langRef.current });
  }, [tool]);
}

export function useRunTracker(tool: string, lang: string) {
  const langRef = useRef(lang);
  langRef.current = lang;
  const last = useRef(0);
  const timer = useRef<number | null>(null);
  return useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const now = Date.now();
      if (now - last.current < 8000) return;
      last.current = now;
      void sendEvent({ tool, event_type: "calculator_run", lang: langRef.current });
    }, 1000);
  }, [tool]);
}

export function rememberLang(lang: "en" | "sv") {
  try {
    localStorage.setItem("sc_lang", lang);
    document.cookie = `sc_lang=${lang}; Path=/; Max-Age=31536000; SameSite=Lax`;
    const url = new URL(window.location.href);
    url.searchParams.set("lang", lang);
    window.history.replaceState(null, "", url);
    document.documentElement.lang = lang;
  } catch {
    document.documentElement.lang = lang;
  }
}
