import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_MARKETPLACES,
  calcEu,
  calcNordic,
  calcReturns,
  euVerdict,
  feesFor,
  profitFor,
  readiness,
  scoreQuiz,
} from "../src/lib/calculators.ts";
import { csvCell } from "../src/lib/csv.ts";
import { formatEur } from "../src/lib/format.ts";
import { plainReport } from "../src/lib/report.ts";
import { createServer } from "node:http";
import { alertHeaders, webhookTarget } from "../src/lib/webhook-url.ts";
import { nordicCopy } from "../src/i18n/nordic.ts";
import { returnsCopy } from "../src/i18n/returns.ts";

function close(actual: number, expected: number, eps = 1e-6) {
  assert.ok(Math.abs(actual - expected) < eps, `${actual} !~ ${expected}`);
}

const euDefaults = {
  price: 29.9,
  vatPct: 25,
  lines: 1,
  cost: 7,
  ship: 4.5,
  payPct: 2.9,
  payFixed: 0.25,
  returnPct: 8,
  returnCost: 6,
  dutyPct: 4,
  bulk: 1.2,
  euShip: 3.5,
};

test("EU defaults match the €3 duty and €2 handling fee", () => {
  const result = calcEu(euDefaults);
  close(result.net, 23.92);
  close(result.vatAmount, 5.98);
  close(result.pay, 1.1171);
  close(result.returns, 0.48);
  assert.equal(result.lowValue, true);
  close(result.dutyOutside, 3);
  close(result.handling, 2);
  close(result.dutyEu, 0.328);
  close(result.profitOutside, 5.8229);
  close(result.profitEu, 10.2949);
  assert.equal(formatEur(result.profitOutside), "€5.82");
  assert.equal(formatEur(result.profitEu), "€10.29");
  assert.equal(result.verdict, "eu");
  assert.equal(
    euVerdict(result, formatEur),
    "EU stock earns €4.47 more per order, about €447.20 per 100 orders.",
  );
  assert.equal(result.marginOutside?.toFixed(1), "24.3");
  assert.equal(result.marginEu?.toFixed(1), "43.0");
  const duty = result.rows.find((row) => row.key === "duty");
  assert.equal(duty?.label, "Customs duty (€3 × 1)");
  assert.equal(formatEur(duty?.outside ?? 0), "−€3.00");
  assert.equal(formatEur(result.rows.find((row) => row.key === "handling")?.eu ?? 1), "€0.00");
});

test("parcels above €150 use the normal duty rate and still pay the handling fee", () => {
  const result = calcEu({ ...euDefaults, price: 200, lines: 2 });
  assert.equal(result.lowValue, false);
  close(result.net, 160);
  close(result.dutyOutside, 0.46);
  close(result.handling, 4);
  close(result.dutyEu, 0.328);
  close(result.profitOutside, 137.51);
  close(result.profitEu, 141.442);
  assert.equal(result.rows.find((row) => row.key === "duty")?.label, "Customs duty (normal rate)");
});

test("€150 still counts as the low-value parcel rate, and item lines round up from zero", () => {
  const atCap = calcEu({ ...euDefaults, price: 150, lines: 0 });
  assert.equal(atCap.lowValue, true);
  assert.equal(atCap.lines, 1);
  close(atCap.dutyOutside, 3);
  const above = calcEu({ ...euDefaults, price: 150.01 });
  assert.equal(above.lowValue, false);
});

test("marketplace defaults match the verified fee table", () => {
  const byId = Object.fromEntries(DEFAULT_MARKETPLACES.map((market) => [market.id, market]));
  assert.equal(byId.tradera.pct, 8);
  assert.equal(byId.tradera.cap, 160);
  assert.equal(byId.tradera.tag, "verified");
  assert.equal(byId.cdon.pct, 15);
  assert.equal(byId.cdon.fixed, 20);
  assert.equal(byId.cdon.monthly, 299);
  assert.equal(byId.fyndiq.pct, 12.5);
  assert.equal(byId.fyndiq.fixed, 10);
  assert.equal(byId.fyndiq.monthly, 449);
  assert.equal(byId.fyndiq.tag, "unverified");
  assert.equal(byId.amazon.pct, 15);
  assert.equal(byId.amazon.monthly, 410);
  assert.equal(byId.etsy.pct, 6.5);
  assert.equal(byId.etsy.fixed, 2);
  assert.equal(byId.etsy.payPct, 4);
  assert.equal(byId.etsy.payFixed, 3);
});

test("default Nordic product profits follow each fee base", () => {
  const order = { cost: 140, ship: 59, shipCharged: 0, vat: 0.25, units: 30 };
  const result = calcNordic(DEFAULT_MARKETPLACES, 399, order, 20);
  const row = (id: string) => result.rows.find((item) => item.id === id)!;
  close(row("tradera").fees, 31.92);
  close(row("tradera").profit, 88.28);
  assert.equal((row("tradera").margin * 100).toFixed(1), "27.7");
  close(row("cdon").fees, 59.85 + 20 + 299 / 30);
  close(row("fyndiq").fees, 39.9 + 10 + 449 / 30);
  close(row("amazon").fees, 59.85 + 410 / 30);
  close(row("etsy").fees, 25.935 + 2 + 18.96);
  close(row("etsy").profit, 73.305);
  assert.equal(result.best?.id, "tradera");
  assert.equal(Math.round(row("tradera").fees), 32);
  assert.equal(Math.round(row("tradera").profit), 88);
  assert.equal(Math.round(row("cdon").profit), 30);
  assert.equal(Math.round(row("fyndiq").profit), 55);
  assert.equal(Math.round(row("amazon").profit), 47);
  assert.equal(Math.round(row("etsy").profit), 73);
  for (const item of result.rows) {
    assert.ok(item.targetPrice !== null && item.targetPrice < 99999);
    const quote = profitFor(
      DEFAULT_MARKETPLACES.find((market) => market.id === item.id)!,
      item.targetPrice,
      order,
    );
    assert.ok(quote.profit / quote.rev >= 0.2 - 1e-6);
  }
});

test("Tradera commission is capped at 160 kr of the sale price", () => {
  const tradera = DEFAULT_MARKETPLACES[0];
  const fees = feesFor(tradera, 5000, 0, 0.25, 30);
  close(fees, 160);
});

test("CDON commission uses price plus shipping charged to the buyer", () => {
  const cdon = DEFAULT_MARKETPLACES[1];
  const fees = feesFor({ ...cdon, monthly: 0 }, 399, 49, 0.25, 30);
  close(fees, (399 + 49) * 0.15 + 20);
});

test("returns cost uses 25% VAT and a full year of orders", () => {
  const result = calcReturns({
    orders: 300,
    returnPct: 15,
    aov: 600,
    marginPct: 50,
    returnShip: 59,
    minutes: 10,
    hourly: 250,
    unsellablePct: 10,
    exchangePct: 20,
  });
  close(result.returnsPerYear, 540);
  close(result.net, 480);
  close(result.ship, 31860);
  close(result.labour, 22500);
  close(result.lost, 12960);
  close(result.kept, 25920);
  close(result.total, 67320);
});

test("withdrawal answers treat anything except yes as a fix", () => {
  const fixes = ["a", "b", "c"];
  const score = scoreQuiz(["y", "n", "u"], fixes);
  assert.deepEqual(score, { yes: 1, answered: 3, total: 3, todo: ["b", "c"] });
  assert.equal(returnsCopy.en.questions.length, 7);
  assert.equal(returnsCopy.sv.questions.length, 7);
  assert.equal(nordicCopy.en.readyItems.length, 9);
  assert.equal(nordicCopy.sv.readyItems.length, 9);
  assert.equal(readiness([true, false, true]).firstMissing, 1);
});

test("reports and csv cells stay plain text", () => {
  const report = plainReport("Title", [{ heading: "Section", lines: ["one"] }]);
  assert.match(report, /^Title\n\nSection\n\none\n$/);
  assert.equal(csvCell('=cmd|"a"'), `"'=cmd|""a"""`);
  assert.equal(webhookTarget("https://example.com/hook")?.href, "https://example.com/hook");
  assert.equal(webhookTarget("javascript:alert(1)"), null);
  assert.equal(webhookTarget("https://user:pass@example.com/hook"), null);
  assert.equal(webhookTarget(""), null);
  const plain = alertHeaders("");
  assert.equal(plain["Content-Type"], "application/json");
  assert.equal(plain.Authorization, undefined);
  assert.equal(plain["X-Signup-Webhook-Secret"], undefined);
});

test("webhook posts the bearer token and the signup secret header", async () => {
  const secret = "hook-secret-test";
  const hits: Array<{ authorization: string | undefined; signup: string | undefined; type: string | undefined; body: string }> = [];
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      hits.push({
        authorization: req.headers.authorization,
        signup: req.headers["x-signup-webhook-secret"] as string | undefined,
        type: req.headers["content-type"],
        body: Buffer.concat(chunks).toString("utf8"),
      });
      res.writeHead(204);
      res.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("no port");
  try {
    const headers = alertHeaders(secret);
    const response = await fetch(`http://127.0.0.1:${address.port}/hook`, {
      method: "POST",
      headers,
      body: JSON.stringify({ type: "waitlist", tool: "eu-landed-cost" }),
    });
    assert.equal(response.status, 204);
    assert.equal(hits.length, 1);
    assert.equal(hits[0]?.authorization, `Bearer ${secret}`);
    assert.equal(hits[0]?.signup, secret);
    assert.equal(hits[0]?.type, "application/json");
    assert.equal(JSON.parse(hits[0]?.body ?? "{}").type, "waitlist");
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});
