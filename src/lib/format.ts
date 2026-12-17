export function parseNum(raw: string): number {
  const value = Number.parseFloat(String(raw).replace(",", "."));
  return Number.isFinite(value) ? value : 0;
}

export function formatEur(value: number): string {
  const amount = Number.isFinite(value) ? value : 0;
  return `${amount < 0 ? "−" : ""}€${Math.abs(amount).toFixed(2)}`;
}

export function formatKr(value: number): string {
  const amount = Number.isFinite(value) ? value : 0;
  const rounded = Math.round(Math.abs(amount));
  return `${amount < 0 ? "−" : ""}${rounded.toLocaleString("sv-SE")} kr`;
}

export function formatMargin(margin: number | null): string {
  if (margin === null) return "0%";
  return `${margin.toFixed(1)}%`;
}

export function formatRatioPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}
