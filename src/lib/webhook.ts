import "server-only";
import { after } from "next/server";
import { alertHeaders, webhookTarget } from "./webhook-url";

export type AlertPayload = {
  type: "waitlist" | "tier_click";
  tool: string;
  tier: string | null;
  lang: string | null;
  utm_source: string | null;
  email?: string;
  created_at: string;
};

export function notifyAlert(payload: AlertPayload): void {
  const url = webhookTarget(process.env.SIGNUP_WEBHOOK_URL);
  if (!url) return;
  const send = async () => {
    const headers: Record<string, string> = {
      ...alertHeaders(process.env.SIGNUP_WEBHOOK_SECRET),
      "x-seller-checks-event": payload.type,
    };
    try {
      await fetch(url.href, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(4000),
        redirect: "error",
      });
    } catch {
      console.error("signup webhook failed");
    }
  };
  try {
    after(() => {
      void send();
    });
  } catch {
    void send();
  }
}
