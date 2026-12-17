"use client";

import { useMemo, useRef, useState } from "react";
import { calcEu, euVerdict, type EuInput } from "@/lib/calculators";
import { formatEur, formatMargin, parseNum } from "@/lib/format";
import { plainReport } from "@/lib/report";
import { NumField, ProductHeader } from "./fields";
import { InlineSignup, TierModal, type SignupText } from "./signup";
import { sendEvent, usePageView, useRunTracker } from "./tracking";

const RULES =
  "Rules used: €3 customs duty per item line on distance sales in parcels worth €150 or less (1 Jul 2026 – 1 Jul 2028); €2 handling fee per item line on distance sales from outside the EU since 1 Nov 2026, any value, non-refundable; above €150 the normal duty rate applies instead of €3. Bulk stock imported as your own inventory pays the normal duty rate and neither charge. Sources below.";

const TIERS = [
  { id: "free", name: "Free", price: "€0", featured: false, points: ["5 product checks a month", "Both routes compared", "Rule notes and sources"] },
  { id: "starter", name: "Starter", price: "€9 / month", featured: true, points: ["Unlimited checks", "Saved products", "Export to CSV"] },
  { id: "pro", name: "Pro", price: "€19 / month", featured: false, points: ["Import your whole catalogue", "Margin alerts when rules change", "EU supplier comparison"] },
] as const;

const signupText: SignupText = {
  email: "Work email",
  emailPh: "you@yourstore.se",
  submit: "Join early access",
  privacy: "Your email is used only to send early-access updates for this tool. No spam, and it is not shared with other companies.",
  invalid: "Please enter a valid email address.",
  success: "You’re on the list. Your summary file is downloading.",
  failed: "That didn’t save. Check the address and try again.",
  download: "Download summary",
  close: "Close",
  planWord: "Plan",
  modalTitle: "Join early access",
};

function money(value: number, paren: boolean) {
  const text = formatEur(value);
  return paren ? `(${text})` : text;
}

export function EuPage() {
  usePageView("eu-landed-cost", "en");
  const markRun = useRunTracker("eu-landed-cost", "en");
  const [price, setPrice] = useState("29.90");
  const [vat, setVat] = useState("25");
  const [lines, setLines] = useState("1");
  const [cost, setCost] = useState("7");
  const [ship, setShip] = useState("4.5");
  const [payPct, setPayPct] = useState("2.9");
  const [payFixed, setPayFixed] = useState("0.25");
  const [returnPct, setReturnPct] = useState("8");
  const [returnCost, setReturnCost] = useState("6");
  const [duty, setDuty] = useState("4");
  const [bulk, setBulk] = useState("1.2");
  const [euShip, setEuShip] = useState("3.5");
  const [tier, setTier] = useState<(typeof TIERS)[number]["id"] | null>(null);
  const lastTier = useRef(0);

  const input: EuInput = useMemo(
    () => ({
      price: parseNum(price),
      vatPct: parseNum(vat),
      lines: parseNum(lines),
      cost: parseNum(cost),
      ship: parseNum(ship),
      payPct: parseNum(payPct),
      payFixed: parseNum(payFixed),
      returnPct: parseNum(returnPct),
      returnCost: parseNum(returnCost),
      dutyPct: parseNum(duty),
      bulk: parseNum(bulk),
      euShip: parseNum(euShip),
    }),
    [price, vat, lines, cost, ship, payPct, payFixed, returnPct, returnCost, duty, bulk, euShip],
  );
  const result = calcEu(input);
  const verdict = euVerdict(result, formatEur);

  function edit(set: (value: string) => void) {
    return (value: string) => {
      set(value);
      markRun();
    };
  }

  function openTier(next: (typeof TIERS)[number]["id"]) {
    const now = Date.now();
    if (now - lastTier.current > 800) {
      lastTier.current = now;
      void sendEvent({ tool: "eu-landed-cost", event_type: "tier_click", lang: "en", tier: next });
    }
    setTier(next);
  }

  function pack() {
    const linesOut = [
      `Sale price incl. VAT: ${formatEur(input.price)}`,
      `VAT rate: ${input.vatPct}%`,
      `Item lines: ${result.lines}`,
      `Product cost: ${formatEur(input.cost)}`,
      `Shipping from outside the EU: ${formatEur(input.ship)}`,
      `Payment fee: ${input.payPct}% + ${formatEur(input.payFixed)}`,
      `Return rate: ${input.returnPct}% at ${formatEur(input.returnCost)} each`,
      `Normal duty rate: ${input.dutyPct}%`,
      `Bulk freight per unit: ${formatEur(input.bulk)}`,
      `EU domestic shipping: ${formatEur(input.euShip)}`,
    ];
    const table = result.rows.map(
      (row) => `${row.label}: outside EU ${money(row.outside, row.paren)}, EU stock ${money(row.eu, row.paren)}`,
    );
    table.push(
      `Profit per order: outside EU ${formatEur(result.profitOutside)}, EU stock ${formatEur(result.profitEu)}`,
      `Margin: outside EU ${formatMargin(result.marginOutside)}, EU stock ${formatMargin(result.marginEu)}`,
    );
    const text = plainReport("Landed — EU landed-cost & margin checker", [
      { heading: "Your inputs", lines: linesOut },
      { heading: "Per order", lines: table },
      { lines: [verdict, "", RULES, "Estimates for planning only, not tax, customs or legal advice."] },
    ]);
    return {
      name: "landed-cost-summary.txt",
      text,
      summary: {
        ...input,
        lines: result.lines,
        profit_outside: Number(result.profitOutside.toFixed(2)),
        profit_eu: Number(result.profitEu.toFixed(2)),
        margin_outside: result.marginOutside === null ? null : Number(result.marginOutside.toFixed(1)),
        margin_eu: result.marginEu === null ? null : Number(result.marginEu.toFixed(1)),
        verdict: result.verdict,
      },
    };
  }

  const chosen = TIERS.find((item) => item.id === tier);

  return (
    <div className="wrap">
      <a className="skip" href="#tool">Skip to the calculator</a>
      <ProductHeader brand="Landed — EU margin checker" badge="Early access" />
      <section className="hero">
        <h1>Know your real margin after the EU’s €3 + €2 parcel charges</h1>
        <p>Enter one product and see landed cost, VAT, duty, handling fee and profit per order, and whether keeping stock inside the EU would earn you more.</p>
        <div className="hero-actions">
          <a className="btn" href="#tool">Check my margin free</a>
          <a className="btn ghost" href="#pricing">See plans</a>
        </div>
      </section>
      <section className="benefits">
        <div className="card"><h2>Profit per product, not guesses</h2><p>See profit after the €3 duty, the €2 handling fee, VAT, payment fees and expected returns.</p></div>
        <div className="card"><h2>Two routes side by side</h2><p>Compare shipping each order from outside the EU with importing stock into the EU.</p></div>
        <div className="card"><h2>Stay ahead of rule changes</h2><p>Pro users get an email when EU parcel rules or thresholds change.</p></div>
      </section>
      <h2 id="tool">Free landed-cost calculator</h2>
      <p className="sub">Change any number. Results update instantly and stay in this browser until you choose to save them.</p>
      <div className="tool">
        <div className="card">
          <NumField id="price" label="Sale price to the customer, incl. VAT (€)" value={price} onChange={edit(setPrice)} />
          <div className="row2">
            <NumField id="vat" label="VAT rate (%)" hint="SE 25" value={vat} onChange={edit(setVat)} />
            <NumField id="lines" label="Item lines per order" value={lines} onChange={edit(setLines)} />
          </div>
          <p className="note" style={{ marginTop: 4 }}>An “item line” is goods with the same tariff code, description and origin. Five identical T-shirts = 1 line.</p>
          <div className="row2">
            <NumField id="cost" label="Product cost per order (€)" value={cost} onChange={edit(setCost)} />
            <NumField id="ship" label="Shipping to customer (€)" value={ship} onChange={edit(setShip)} />
          </div>
          <div className="row2">
            <NumField id="payp" label="Payment fee (%)" value={payPct} onChange={edit(setPayPct)} />
            <NumField id="payf" label="Payment fee fixed (€)" value={payFixed} onChange={edit(setPayFixed)} />
          </div>
          <div className="row2">
            <NumField id="rr" label="Return rate (%)" value={returnPct} onChange={edit(setReturnPct)} />
            <NumField id="rc" label="Cost per return (€)" value={returnCost} onChange={edit(setReturnCost)} />
          </div>
          <p style={{ margin: "18px 0 0", fontWeight: 600 }}>Compare with importing stock into the EU</p>
          <div className="row2">
            <NumField id="duty" label="Normal duty rate (%)" hint="check TARIC" value={duty} onChange={edit(setDuty)} />
            <NumField id="bulk" label="Bulk freight + clearance per unit (€)" value={bulk} onChange={edit(setBulk)} />
          </div>
          <NumField id="euship" label="EU domestic shipping to customer (€)" value={euShip} onChange={edit(setEuShip)} />
        </div>
        <div className="card">
          <div className="scroll">
            <table>
              <thead>
                <tr><th>Per order</th><th className="n">Ship from outside EU</th><th className="n">EU stock</th></tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.key}>
                    <td>{row.label}</td>
                    <td className="n">{money(row.outside, row.paren)}</td>
                    <td className="n">{money(row.eu, row.paren)}</td>
                  </tr>
                ))}
                <tr className="total">
                  <td>Profit per order</td>
                  <td className={`n ${result.profitOutside >= 0 ? "pos" : "neg"}`} data-testid="profit-outside">{formatEur(result.profitOutside)}</td>
                  <td className={`n ${result.profitEu >= 0 ? "pos" : "neg"}`} data-testid="profit-eu">{formatEur(result.profitEu)}</td>
                </tr>
                <tr>
                  <td>Margin on revenue excl. VAT</td>
                  <td className="n" data-testid="margin-outside">{formatMargin(result.marginOutside)}</td>
                  <td className="n" data-testid="margin-eu">{formatMargin(result.marginEu)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p id="verdict" data-testid="verdict" style={{ margin: "14px 0 0", fontWeight: 600 }}>{verdict}</p>
          <p className="note">{RULES}</p>
        </div>
      </div>
      <h2 id="pricing">Plans</h2>
      <p className="sub">Early-access pricing. No payment is taken on this page.</p>
      <div className="pricing">
        {TIERS.map((item) => (
          <div className={`card tier${item.featured ? " featured" : ""}`} key={item.id}>
            <h3>{item.name}</h3>
            <div className="price">{item.price}</div>
            <ul>{item.points.map((point) => <li key={point}>{point}</li>)}</ul>
            <button className={item.featured ? "btn" : "btn ghost"} type="button" onClick={() => openTier(item.id)}>Join early access</button>
          </div>
        ))}
      </div>
      <InlineSignup tool="eu-landed-cost" lang="en" title="Get notified when it launches" sub="Get one email when early access opens. No spam, and you can unsubscribe anytime." text={signupText} build={pack} />
      <footer>
        <p>
          Sources: <a href="https://equilinq.eu/guides/eu-3-euro-parcel-charge-july-2026">Equilinq guide to the €3 duty and €2 handling fee</a>
          {" · "}
          <a href="https://trade.ec.europa.eu/access-to-markets/en/news/eu-applies-eu3-customs-duty-item-low-value-e-commerce-consignments">European Commission, Access2Markets</a>
          {" · "}
          <a href="https://dotsland.com/en/eu-customs-handling-fee-2-euros-1-november/">€2 handling fee explainer</a>
          . Normal duty rates vary by product: check the EU TARIC database.
        </p>
        <p>Estimates for planning only, not tax, customs or legal advice.</p>
        <p><a href="/">More seller tools</a></p>
      </footer>
      <TierModal
        tool="eu-landed-cost"
        lang="en"
        open={tier !== null}
        tier={tier}
        tierLabel={chosen?.name ?? ""}
        text={signupText}
        build={pack}
        onClose={() => setTier(null)}
      />
    </div>
  );
}
