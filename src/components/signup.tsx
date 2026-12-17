"use client";

import { useEffect, useRef, useState } from "react";
import { utmSource } from "./tracking";

export type SignupText = {
  email: string;
  emailPh: string;
  submit: string;
  privacy: string;
  invalid: string;
  success: string;
  failed: string;
  download: string;
  close: string;
  planWord: string;
  modalTitle: string;
};

type Pack = { name: string; text: string; summary: Record<string, unknown> };

function downloadText(name: string, text: string) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function useSignup(tool: string, lang: string) {
  const [state, setState] = useState<"idle" | "saving" | "done" | "invalid" | "error">("idle");
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);

  async function submit(email: string, tier: string | null, pack: Pack) {
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setState("invalid");
      setFile(null);
      return;
    }
    setState("saving");
    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          tool,
          email: trimmed,
          selected_tier: tier,
          lang,
          utm_source: utmSource(),
          summary_json: pack.summary,
        }),
      });
      if (!response.ok) {
        setState("error");
        return;
      }
      setFile({ name: pack.name, text: pack.text });
      setState("done");
      downloadText(pack.name, pack.text);
    } catch {
      setState("error");
    }
  }

  return {
    state,
    file,
    submit,
    reset() {
      setState("idle");
      setFile(null);
    },
  };
}

function Status({
  state,
  text,
  file,
}: {
  state: "idle" | "saving" | "done" | "invalid" | "error";
  text: SignupText;
  file: { name: string; text: string } | null;
}) {
  if (state === "idle" || state === "saving") return null;
  const message = state === "done" ? text.success : state === "invalid" ? text.invalid : text.failed;
  return (
    <div className="ok" role="status" data-testid={state === "done" ? "signup-ok" : "signup-error"}>
      <div>{message}</div>
      {state === "done" && file ? (
        <button type="button" className="btn ghost" style={{ marginTop: 10 }} onClick={() => downloadText(file.name, file.text)}>
          {text.download}
        </button>
      ) : null}
    </div>
  );
}

export function InlineSignup({
  tool,
  lang,
  title,
  sub,
  text,
  build,
}: {
  tool: string;
  lang: string;
  title: string;
  sub: string;
  text: SignupText;
  build: () => Pack;
}) {
  const form = useSignup(tool, lang);
  const [email, setEmail] = useState("");
  return (
    <section>
      <h2>{title}</h2>
      <p className="sub">{sub}</p>
      <div className="card">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void form.submit(email, null, build());
          }}
        >
          <label htmlFor={`${tool}-wait-email`}>{text.email}</label>
          <div className="wait">
            <input
              id={`${tool}-wait-email`}
              type="email"
              value={email}
              placeholder={text.emailPh}
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
            />
            <button className="btn" type="submit" disabled={form.state === "saving"}>
              {text.submit}
            </button>
          </div>
          <p className="note">{text.privacy}</p>
          <Status state={form.state} text={text} file={form.file} />
        </form>
      </div>
    </section>
  );
}

export function TierModal({
  tool,
  lang,
  open,
  tier,
  tierLabel,
  text,
  build,
  onClose,
}: {
  tool: string;
  lang: string;
  open: boolean;
  tier: string | null;
  tierLabel: string;
  text: SignupText;
  build: () => Pack;
  onClose: () => void;
}) {
  const form = useSignup(tool, lang);
  const [email, setEmail] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    form.reset();
    setEmail("");
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
    // Reset only when the dialog opens for a tier.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tier]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !tier) return null;
  return (
    <div className="modal-bg" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="plan-title">
        <h3 id="plan-title">{text.modalTitle}</h3>
        <p className="sub" style={{ marginBottom: 6 }}>
          {text.planWord}: <b>{tierLabel}</b>
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void form.submit(email, tier, build());
          }}
        >
          <label htmlFor="plan-email">{text.email}</label>
          <input
            id="plan-email"
            ref={inputRef}
            type="email"
            value={email}
            placeholder={text.emailPh}
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
          />
          <div className="actions">
            <button className="btn" type="submit" disabled={form.state === "saving"}>
              {text.submit}
            </button>
            <button className="btn ghost" type="button" onClick={onClose}>
              {text.close}
            </button>
          </div>
          <p className="note">{text.privacy}</p>
          <Status state={form.state} text={text} file={form.file} />
        </form>
      </div>
    </div>
  );
}
