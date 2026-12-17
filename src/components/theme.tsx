"use client";

import { useEffect, useState } from "react";

type Mode = "auto" | "light" | "dark";

export function ThemeToggle() {
  const [mode, setMode] = useState<Mode>("auto");

  useEffect(() => {
    const saved = localStorage.getItem("sc_theme");
    if (saved === "light" || saved === "dark") setMode(saved);
  }, []);

  function apply(next: Mode) {
    setMode(next);
    if (next === "auto") {
      localStorage.removeItem("sc_theme");
      document.documentElement.removeAttribute("data-theme");
      return;
    }
    localStorage.setItem("sc_theme", next);
    document.documentElement.setAttribute("data-theme", next);
  }

  const label = mode === "auto" ? "Auto" : mode === "light" ? "Light" : "Dark";
  return (
    <button
      type="button"
      className="text-btn"
      aria-label={`Theme: ${label}`}
      onClick={() => apply(mode === "auto" ? "light" : mode === "light" ? "dark" : "auto")}
    >
      {label}
    </button>
  );
}

export function LangToggle({
  lang,
  label,
  onChange,
}: {
  lang: "en" | "sv";
  label: string;
  onChange: (lang: "en" | "sv") => void;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      <button type="button" aria-pressed={lang === "en"} onClick={() => onChange("en")}>
        English
      </button>
      <button type="button" aria-pressed={lang === "sv"} data-testid="lang-sv" onClick={() => onChange("sv")}>
        Svenska
      </button>
    </div>
  );
}
