import { readFileSync } from "node:fs";

// `next dev` loads these itself. This script is for `node scripts/migrate.mjs`,
// which does not. Existing environment variables stay as they are, so Vercel
// and the shell win over files. `.env.local` overlays `.env`.

function parseEnvFile(path) {
  const values = new Map();
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return values;
  }
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === "" || line.startsWith("#")) continue;
    const stripped = line.startsWith("export ") ? line.slice(7).trim() : line;
    const eq = stripped.indexOf("=");
    if (eq <= 0) continue;
    const key = stripped.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = stripped.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }
    values.set(key, value.replace(/\\n/g, "\n"));
  }
  return values;
}

const merged = parseEnvFile(".env");
for (const [key, value] of parseEnvFile(".env.local")) merged.set(key, value);
for (const [key, value] of merged) {
  if (process.env[key] === undefined) process.env[key] = value;
}
