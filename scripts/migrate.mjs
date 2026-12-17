import "./load-env.mjs";
import { readFile, readdir } from "node:fs/promises";
import pg from "pg";
import { connectionConfig } from "../src/lib/postgres-url.mjs";

const databaseUrl = process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim() || "";
// Migrations need one session (advisory lock, BEGIN/COMMIT). Prefer the direct
// Neon URL Vercel injects, then the pooled URL the app uses.
const url =
  process.env.DATABASE_URL_UNPOOLED?.trim() ||
  process.env.POSTGRES_URL_NON_POOLING?.trim() ||
  databaseUrl;

const files = (await readdir("migrations").catch(() => []))
  .filter((file) => file.endsWith(".sql"))
  .sort();

if (url === "" || files.length === 0) {
  console.log("migrate: nothing to do");
  process.exit(0);
}

function statementsOf(sql) {
  return sql
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !part.split("\n").every((line) => {
      const trimmed = line.trim();
      return trimmed === "" || trimmed.startsWith("--");
    }));
}

function hostnameOf(connectionString) {
  try {
    return new URL(connectionString).hostname;
  } catch {
    return "";
  }
}

const host = hostnameOf(url);
if (host.includes("-pooler")) {
  console.log(
    "migrate: using a Neon pooler host. Set DATABASE_URL_UNPOOLED or POSTGRES_URL_NON_POOLING for a direct session.",
  );
}

const client = new pg.Client(connectionConfig(url));
await client.connect();
try {
  await client.query("set lock_timeout = '60s'");
  await client.query("select pg_advisory_lock(7272741)");
  await client.query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const done = new Set(
    (await client.query("select name from schema_migrations")).rows.map((row) => row.name),
  );
  const pending = files.filter((name) => !done.has(name));
  if (pending.length === 0) {
    console.log("migrate: up to date");
  }
  for (const file of pending) {
    await client.query("begin");
    try {
      // migrations/001_init.sql uses IF NOT EXISTS, so a re-run is safe if the
      // schema_migrations row was never recorded.
      const migration = await readFile(`migrations/${file}`, "utf8");
      for (const statement of statementsOf(migration)) {
        await client.query(statement);
      }
      await client.query("insert into schema_migrations (name) values ($1)", [file]);
      await client.query("commit");
      console.log(`migrate: applied ${file}`);
    } catch (error) {
      await client.query("rollback");
      throw error;
    }
  }
} finally {
  await client.end();
}
