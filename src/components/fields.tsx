"use client";

import type { ReactNode } from "react";
import { ThemeToggle } from "./theme";

export function NumField({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id}>
        {label}
        {hint ? <> <small>{hint}</small></> : null}
      </label>
      <input
        id={id}
        value={value}
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function ProductHeader({
  brand,
  badge,
  children,
}: {
  brand: string;
  badge: string;
  children?: ReactNode;
}) {
  return (
    <header className="top">
      <div className="brand">{brand}</div>
      <div className="top-actions">
        <span className="tag">{badge}</span>
        {children}
        <ThemeToggle />
      </div>
    </header>
  );
}
