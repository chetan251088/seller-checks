"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_MARKETPLACES,
  calcNordic,
  readiness,
  type FeeBase,
  type FeeTag,
  type MarketplaceFee,
  type MarketplaceId,
} from "@/lib/calculators";
import { formatKr, formatRatioPercent, parseNum } from "@/lib/format";
import { plainReport } from "@/lib/report";
import { nordicCopy, type Lang } from "@/i18n/nordic";
import { NumField, ProductHeader } from "./fields";
import { InlineSignup, TierModal, type SignupText } from "./signup";
import { rememberLang, sendEvent, usePageView, useRunTracker } from "./tracking";
import { LangToggle } from "./theme";

type FeeDraft = {
  id: MarketplaceId;
  pct: string;
  fixed: string;
  monthly: string;
  payPct: string;
  payFixed: string;
  cap: number;
  base: FeeBase;
  tag: FeeTag;
};

const SOURCES = [
  ["https://www.tradera.com/support/se/posts/vad-kostar-det-att-saelja-foeretag/", "Tradera business fees"],
  ["https://business.tradera.com/priser/", "Tradera business plans"],
  ["https://storage.googleapis.com/cdon-public-storage/terms/CDON%20Merchant%20Agreement.pdf", "CDON Merchant Agreement (sections 13.2–13.12)"],
  ["https://sell.amazon.se/priser", "Amazon.se seller pricing"],
  ["https://help.etsy.com/hc/en-us/articles/115014483627-What-are-the-Fees-and-Taxes-for-Selling-on-Etsy", "Etsy fees"],
  ["https://help.etsy.com/hc/en-gb/articles/115015628847-What-are-Payment-Processing-Fees-for-Selling-on-Etsy", "Etsy payment processing by country"],
] as const;

function drafts(): FeeDraft[] {
  return DEFAULT_MARKETPLACES.map((market) => ({
    id: market.id,
    pct: String(market.pct),
    fixed: String(market.fixed),
    monthly: String(market.monthly),
    payPct: String(market.payPct),
    payFixed: String(market.payFixed),
    cap: market.cap,
    base: market.base,
    tag: market.tag,
  }));
}

export function NordicPage({ initialLang }: { initialLang: Lang }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const copy = nordicCopy[lang];
  usePageView("nordic-marketplace-profit", lang);
  const markRun = useRunTracker("nordic-marketplace-profit", lang);
  const [price, setPrice] = useState("399");
  const [cost, setCost] = useState("140");
  const [ship, setShip] = useState("59");
  const [shipCharged, setShipCharged] = useState("0");
  const [vat, setVat] = useState("25");
  const [units, setUnits] = useState("30");
  const [target, setTarget] = useState("20");
  const [fees, setFees] = useState<FeeDraft[]>(drafts);
  const [checked, setChecked] = useState<boolean[]>(() => copy.readyItems.map(() => false));
  const [tier, setTier] = useState<"free" | "starter" | "pro" | null>(null);
  const lastTier = useRef(0);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const markets: MarketplaceFee[] = useMemo(
    () =>
      fees.map((fee) => ({
        id: fee.id,
        name: copy.markets[fee.id],
        pct: parseNum(fee.pct),
        base: fee.base,
        cap: fee.cap,
        fixed: parseNum(fee.fixed),
        monthly: parseNum(fee.monthly),
        payPct: parseNum(fee.payPct),
        payFixed: parseNum(fee.payFixed),
        tag: fee.tag,
      })),
    [fees, copy],
  );
  const order = {
    cost: parseNum(cost),
    ship: parseNum(ship),
    shipCharged: parseNum(shipCharged),
    vat: parseNum(vat) / 100,
    units: parseNum(units),
  };
  const result = calcNordic(markets, parseNum(price), order, parseNum(target));
  const ready = readiness(checked);

  function edit(set: (value: string) => void) {
    return (value: string) => {
      set(value);
      markRun();
    };
  }

  function setFee(id: MarketplaceId, key: "pct" | "fixed" | "monthly" | "payPct" | "payFixed", value: string) {
    setFees((current) => current.map((fee) => (fee.id === id ? { ...fee, [key]: value } : fee)));
    markRun();
  }

  function chooseLang(next: Lang) {
    setLang(next);
    rememberLang(next);
  }

  function openTier(next: "free" | "starter" | "pro") {
    const now = Date.now();
    if (now - lastTier.current > 800) {
      lastTier.current = now;
      void sendEvent({ tool: "nordic-marketplace-profit", event_type: "tier_click", lang, tier: next });
    }
    setTier(next);
  }

  const plans = [
    { id: "free" as const, name: copy.freeName, price: copy.freePrice, featured: false, points: [copy.free1, copy.free2, copy.free3] },
    { id: "starter" as const, name: copy.starterName, price: copy.starterPrice, featured: true, points: [copy.starter1, copy.starter2, copy.starter3] },
    { id: "pro" as const, name: copy.proName, price: copy.proPrice, featured: false, points: [copy.pro1, copy.pro2, copy.pro3] },
  ];
  const signupText: SignupText = {
    email: copy.email,
    emailPh: copy.emailPh,
    submit: copy.join,
    privacy: copy.privacy,
    invalid: copy.invalid,
    success: copy.success,
    failed: copy.failed,
    download: copy.download,
    close: copy.close,
    planWord: copy.planWord,
    modalTitle: copy.modalTitle,
  };

  function pack() {
    const table = result.rows.map((row) => {
      const priceFor = row.targetPrice === null ? "—" : formatKr(row.targetPrice);
      const unverified = row.tag === "unverified" ? ` (${copy.tags.unverified})` : "";
      return `${row.name}${unverified}: ${copy.tableFees} ${formatKr(row.fees)}, ${copy.tableProfit} ${formatKr(row.profit)}, ${copy.tableMargin} ${formatRatioPercent(row.margin)}, ${copy.tableTarget} ${priceFor}`;
    });
    const missing = copy.readyItems.filter((_, index) => !checked[index]);
    const text = plainReport("Kanal — Nordic marketplace profit checker", [
      {
        heading: lang === "sv" ? "Dina uppgifter" : "Your inputs",
        lines: [
          `${copy.price}: ${price}`,
          `${copy.cost}: ${cost}`,
          `${copy.ship}: ${ship}`,
          `${copy.shipCharged}: ${shipCharged}`,
          `${copy.vat}: ${vat}`,
          `${copy.units}: ${units}`,
          `${copy.target}: ${target}`,
        ],
      },
      { heading: lang === "sv" ? "Jämförelse" : "Comparison", lines: table },
      { lines: [result.best ? copy.bestLine(result.best.name, formatKr(result.best.profit)) : ""] },
      {
        heading: copy.readyTitle,
        lines: [
          `${copy.readyCount(ready.done, ready.total)} ${ready.firstMissing === -1 ? copy.readyDone : copy.readyNext(copy.readyItems[ready.firstMissing] ?? "")}`,
          ...missing.map((item) => `- ${item}`),
        ],
      },
      { lines: [copy.feeExplainer, copy.disclaimer] },
    ]);
    return {
      name: "marketplace-profit-summary.txt",
      text,
      summary: {
        lang,
        price: parseNum(price),
        cost: order.cost,
        ship: order.ship,
        ship_charged: order.shipCharged,
        vat_pct: parseNum(vat),
        units: order.units,
        target_pct: parseNum(target),
        rows: result.rows.map((row) => ({
          id: row.id,
          fees: Math.round(row.fees),
          profit: Math.round(row.profit),
          margin_pct: Number((row.margin * 100).toFixed(1)),
          target_price: row.targetPrice === null ? null : Math.round(row.targetPrice),
          unverified: row.tag === "unverified",
        })),
        ready: ready.done,
        ready_total: ready.total,
      },
    };
  }

  const readyText = `${copy.readyCount(ready.done, ready.total)} ${
    ready.firstMissing === -1 ? copy.readyDone : copy.readyNext(copy.readyItems[ready.firstMissing] ?? "")
  }`;

  return (
    <div className="wrap theme-kanal">
      <a className="skip" href="#tool">{copy.skip}</a>
      <ProductHeader brand={copy.header} badge={copy.badge}>
        <LangToggle lang={lang} label={copy.langLabel} onChange={chooseLang} />
      </ProductHeader>
      <section className="hero">
        <h1>{copy.h1}</h1>
        <p>{copy.lede}</p>
        <div className="hero-actions">
          <a className="btn" href="#tool">{copy.cta}</a>
          <a className="btn ghost" href="#pricing">{copy.plansCta}</a>
        </div>
      </section>
      <section className="benefits">
        <div className="card"><h2>{copy.b1t}</h2><p>{copy.b1p}</p></div>
        <div className="card"><h2>{copy.b2t}</h2><p>{copy.b2p}</p></div>
        <div className="card"><h2>{copy.b3t}</h2><p>{copy.b3p}</p></div>
      </section>
      <h2 id="tool">{copy.toolTitle}</h2>
      <p className="sub">{copy.toolSub}</p>
      <div className="tool">
        <div className="card">
          <NumField id="bp" label={copy.price} value={price} onChange={edit(setPrice)} />
          <div className="row2">
            <NumField id="bc" label={copy.cost} value={cost} onChange={edit(setCost)} />
            <NumField id="bs" label={copy.ship} value={ship} onChange={edit(setShip)} />
          </div>
          <div className="row2">
            <NumField id="bsc" label={copy.shipCharged} value={shipCharged} onChange={edit(setShipCharged)} />
            <NumField id="bv" label={copy.vat} value={vat} onChange={edit(setVat)} />
          </div>
          <div className="row2">
            <NumField id="bu" label={copy.units} value={units} onChange={edit(setUnits)} />
            <NumField id="bt" label={copy.target} value={target} onChange={edit(setTarget)} />
          </div>
          <details style={{ marginTop: 16 }}>
            <summary>{copy.editFees}</summary>
            {fees.map((fee) => (
              <div className="fee-block" key={fee.id}>
                <b>{copy.markets[fee.id]}</b> <span className="tag">{copy.tags[fee.tag]}</span>
                <div className="row2">
                  <NumField id={`${fee.id}-pct`} label={copy.editCommission} value={fee.pct} onChange={(value) => setFee(fee.id, "pct", value)} />
                  <NumField id={`${fee.id}-fixed`} label={fee.id === "etsy" ? copy.editListing : copy.editFixed} value={fee.fixed} onChange={(value) => setFee(fee.id, "fixed", value)} />
                </div>
                <div className="row2">
                  <NumField id={`${fee.id}-monthly`} label={copy.editMonthly} value={fee.monthly} onChange={(value) => setFee(fee.id, "monthly", value)} />
                  {fee.id === "etsy" ? (
                    <div>
                      <label>{copy.editPayment}</label>
                      <div className="row2">
                        <input aria-label={copy.editPayment} value={fee.payPct} inputMode="decimal" onChange={(event) => setFee("etsy", "payPct", event.target.value)} />
                        <input aria-label="kr" value={fee.payFixed} inputMode="decimal" onChange={(event) => setFee("etsy", "payFixed", event.target.value)} />
                      </div>
                    </div>
                  ) : <div />}
                </div>
              </div>
            ))}
            <p className="note">{copy.feeNote}</p>
          </details>
        </div>
        <div className="card">
          <div className="scroll market-table">
            <table>
              <thead>
                <tr>
                  <th>{copy.tableMarket}</th>
                  <th className="n">{copy.tableFees}</th>
                  <th className="n">{copy.tableProfit}</th>
                  <th className="n">{copy.tableMargin}</th>
                  <th className="n">{copy.tableTarget}</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.id} data-market={row.id}>
                    <td>
                      {row.name}
                      {row.tag === "unverified" ? <> <span className="tag">{copy.tags.unverified}</span></> : null}
                    </td>
                    <td className="n">{formatKr(row.fees)}</td>
                    <td className={`n ${row.profit >= 0 ? "pos" : "neg"}`} data-testid={`profit-${row.id}`}>{formatKr(row.profit)}</td>
                    <td className="n">{formatRatioPercent(row.margin)}</td>
                    <td className="n" data-testid={`target-${row.id}`}>{row.targetPrice === null ? "—" : formatKr(row.targetPrice)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="market-cards">
            {result.rows.map((row) => (
              <article className="market-card" key={row.id}>
                <h3>
                  {row.name}
                  {row.tag === "unverified" ? <> <span className="tag">{copy.tags.unverified}</span></> : null}
                </h3>
                <div className="stat"><span>{copy.tableFees}</span><b>{formatKr(row.fees)}</b></div>
                <div className="stat"><span>{copy.tableProfit}</span><b className={row.profit >= 0 ? "pos" : "neg"} data-testid={`profit-card-${row.id}`}>{formatKr(row.profit)}</b></div>
                <div className="stat"><span>{copy.tableMargin}</span><b>{formatRatioPercent(row.margin)}</b></div>
                <div className="stat"><span>{copy.tableTarget}</span><b>{row.targetPrice === null ? "—" : formatKr(row.targetPrice)}</b></div>
              </article>
            ))}
          </div>
          <p data-testid="best" style={{ margin: "14px 0 0", fontWeight: 600 }}>
            {result.best ? copy.bestLine(result.best.name, formatKr(result.best.profit)) : ""}
          </p>
          <p className="note">{copy.feeExplainer}</p>
        </div>
      </div>
      <h2>{copy.readyTitle}</h2>
      <p className="sub">{copy.readySub}</p>
      <div className="card" id="ready">
        {copy.readyItems.map((item, index) => (
          <label className="chk" key={item}>
            <input
              type="checkbox"
              checked={checked[index] ?? false}
              onChange={(event) => {
                const on = event.target.checked;
                setChecked((current) => current.map((value, itemIndex) => (itemIndex === index ? on : value)));
                markRun();
              }}
            />
            <span>{item}</span>
          </label>
        ))}
      </div>
      <p data-testid="ready-out" style={{ fontWeight: 600 }}>{readyText}</p>
      <h2 id="pricing">{copy.planTitle}</h2>
      <p className="sub">{copy.planSub}</p>
      <div className="pricing">
        {plans.map((item) => (
          <div className={`card tier${item.featured ? " featured" : ""}`} key={item.id}>
            <h3>{item.name}</h3>
            <div className="price">{item.price}</div>
            <ul>{item.points.map((point) => <li key={point}>{point}</li>)}</ul>
            <button className={item.featured ? "btn" : "btn ghost"} type="button" onClick={() => openTier(item.id)}>{copy.join}</button>
          </div>
        ))}
      </div>
      <InlineSignup tool="nordic-marketplace-profit" lang={lang} title={copy.waitTitle} sub={copy.waitSub} text={signupText} build={pack} />
      <footer>
        <p>
          {copy.sourcesIntro}{" "}
          {SOURCES.map(([href, label], index) => (
            <span key={href}>
              {index > 0 ? " · " : null}
              <a href={href}>{label}</a>
            </span>
          ))}
          . {copy.fyndiqNote} (<a href="https://fyndiq.se/fyndiq/sell-on-fyndiq/">fyndiq.se</a>).
        </p>
        <p>{copy.disclaimer}</p>
        <p><a href="/">{copy.more}</a></p>
      </footer>
      <TierModal
        tool="nordic-marketplace-profit"
        lang={lang}
        open={tier !== null}
        tier={tier}
        tierLabel={plans.find((item) => item.id === tier)?.name ?? ""}
        text={signupText}
        build={pack}
        onClose={() => setTier(null)}
      />
    </div>
  );
}
