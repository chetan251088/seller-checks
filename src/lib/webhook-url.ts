export function alertHeaders(secret: string | undefined): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const value = secret?.trim() ?? "";
  if (!value || /[\r\n]/.test(value)) return headers;
  headers.Authorization = `Bearer ${value}`;
  headers["X-Signup-Webhook-Secret"] = value;
  return headers;
}

export function webhookTarget(raw: string | undefined): URL | null {
  const value = raw?.trim() ?? "";
  if (!value || value.length > 2000) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password) return null;
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url;
  } catch {
    return null;
  }
}
