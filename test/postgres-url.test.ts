import assert from "node:assert/strict";
import test from "node:test";
import pg from "pg";
import { connectionConfig, postgresSsl } from "../src/lib/postgres-url.mjs";

const local = "postgres://seller:seller@localhost:5432/seller_checks";
const neonHost = "ep-example.eu-central-1.aws.neon.tech";
const neon = `postgresql://USER:PASSWORD@${neonHost}/neondb?sslmode=require`;

test("local Postgres without sslmode stays a plain connection", () => {
  assert.equal(postgresSsl(local), undefined);
  assert.equal(postgresSsl("postgres://127.0.0.1:5432/seller_checks"), undefined);
  assert.equal(postgresSsl("postgresql://USER:PASSWORD@neon.tech.example.com/neondb"), undefined);
});

test("neon.tech and sslmode=require enable TLS", () => {
  assert.deepEqual(postgresSsl(neon), { rejectUnauthorized: false });
  assert.deepEqual(postgresSsl(`${local}?sslmode=require`), { rejectUnauthorized: false });
  assert.deepEqual(postgresSsl(`${local}?sslmode=REQUIRE`), { rejectUnauthorized: false });
  assert.deepEqual(
    postgresSsl(`postgresql://USER:PASSWORD@${neonHost}/neondb`),
    { rejectUnauthorized: false },
  );
});

test("verify-full checks the certificate and disable turns SSL off", () => {
  assert.deepEqual(postgresSsl(`postgresql://USER:PASSWORD@${neonHost}/neondb?sslmode=verify-full`), {
    rejectUnauthorized: true,
  });
  assert.deepEqual(postgresSsl(`${local}?sslmode=verify-ca`), { rejectUnauthorized: true });
  assert.equal(postgresSsl(`postgresql://USER:PASSWORD@${neonHost}/neondb?sslmode=disable`), false);
});

test("pg receives the TLS choice instead of re-parsing sslmode", () => {
  const warnings: Error[] = [];
  const onWarning = (warning: Error) => warnings.push(warning);
  process.on("warning", onWarning);
  try {
    const neonClient = new pg.Client(connectionConfig(neon));
    assert.deepEqual(neonClient.connectionParameters.ssl, { rejectUnauthorized: false });
    assert.equal(neonClient.connectionParameters.host, neonHost);

    const localClient = new pg.Client(connectionConfig(local));
    assert.equal(localClient.connectionParameters.ssl, false);
    assert.equal(localClient.connectionParameters.host, "localhost");

    const verify = new pg.Client(
      connectionConfig(`postgresql://USER:PASSWORD@${neonHost}/neondb?sslmode=verify-full`),
    );
    assert.deepEqual(verify.connectionParameters.ssl, { rejectUnauthorized: true });
    assert.equal(
      warnings.some((warning) => /sslmode/i.test(warning.message)),
      false,
    );
  } finally {
    process.off("warning", onWarning);
  }
});
