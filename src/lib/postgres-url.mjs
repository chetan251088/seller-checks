// Shared by the Next.js server and scripts/migrate.mjs.
// Neon and any sslmode that asks for TLS get SSL. Local Postgres URLs
// without sslmode stay on a plain connection.
//
// pg 8 parses sslmode from the connection string after the config object, so
// an explicit `ssl` option is overwritten, and `sslmode=require` is treated as
// `verify-full` (which fails on some Neon chains). When we choose SSL, the
// sslmode query param is removed and `ssl` is set directly.

const SSL_QUERY_KEYS = ["sslmode", "ssl", "uselibpqcompat"];

export function postgresSsl(connectionString) {
  const { hostname, sslmode } = connectionTarget(connectionString);
  const mode = sslmode.toLowerCase();
  if (mode === "disable") return false;

  const neon = hostname === "neon.tech" || hostname.endsWith(".neon.tech");
  if (mode === "verify-full" || mode === "verify-ca") {
    return { rejectUnauthorized: true };
  }
  if (neon || mode === "require" || mode === "prefer" || mode === "no-verify") {
    // `require` matches libpq: encrypt, and accept Neon's certificate chain
    // on Vercel and current Node without a custom CA bundle.
    return { rejectUnauthorized: false };
  }
  return undefined;
}

export function connectionConfig(connectionString) {
  const ssl = postgresSsl(connectionString);
  if (ssl === undefined) return { connectionString };
  return {
    connectionString: withoutSslParams(connectionString),
    ssl,
  };
}

function connectionTarget(connectionString) {
  try {
    const parsed = new URL(connectionString);
    return {
      hostname: parsed.hostname,
      sslmode: parsed.searchParams.get("sslmode") ?? "",
    };
  } catch {
    const hostMatch = connectionString.match(/@([^/:?\s]+)/);
    const sslMatch = connectionString.match(/[?&]sslmode=([^&\s]+)/i);
    return {
      hostname: hostMatch?.[1] ?? "",
      sslmode: sslMatch?.[1] ?? "",
    };
  }
}

function withoutSslParams(connectionString) {
  try {
    const parsed = new URL(connectionString);
    for (const key of SSL_QUERY_KEYS) parsed.searchParams.delete(key);
    return parsed.toString();
  } catch {
    return connectionString
      .replace(/([?&])(?:sslmode|ssl|uselibpqcompat)=[^&]*/gi, "$1")
      .replace(/\?&/g, "?")
      .replace(/&&/g, "&")
      .replace(/[?&]$/, "");
  }
}
