"use client";

import { useEffect, useRef, useState } from "react";
import { calcReturns, scoreQuiz, type QuizAnswer } from "@/lib/calculators";
import { formatKr, parseNum } from "@/lib/format";
import { plainReport } from "@/lib/report";
import { returnsCopy } from "@/i18n/returns";
import { NumField, ProductHeader } from "./fields";
import { InlineSignup, TierModal, type SignupText } from "./signup";
import { rememberLang, sendEvent, usePageView, useRunTracker } from "./tracking";
import { LangToggle } from "./theme";

type Lang = "en" | "sv";

export function ReturnsPage({ initialLang }: { initialLang: Lang }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const copy = returnsCopy[lang];
  usePageView("nordic-returns-desk", lang);
  const markRun = useRunTracker("nordic-returns-desk", lang);
  const [answers, setAnswers] = useState<QuizAnswer[]>(() => copy.questions.map(() => ""));
  const [orders, setOrders] = useState("300");
  const [returnPct, setReturnPct] = useState("15");
  const [aov, setAov] = useState("600");
  const [margin, setMargin] = useState("50");
  const [returnShip, setReturnShip] = useState("59");
  const [minutes, setMinutes] = useState("10");
  const [hourly, setHourly] = useState("250");
  const [unsellable, setUnsellable] = useState("10");
  const [exchange, setExchange] = useState("20");
  const [tier, setTier] = useState<"free" | "starter" | "pro" | null>(null);
  const lastTier = useRef(0);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const score = scoreQuiz(answers, copy.questions.map((item) => item.fix));
  const costs = calcReturns({
    orders: parseNum(orders),
    returnPct: parseNum(returnPct),
    aov: parseNum(aov),
    marginPct: parseNum(margin),
    returnShip: parseNum(returnShip),
    minutes: parseNum(minutes),
    hourly: parseNum(hourly),
    unsellablePct: parseNum(unsellable),
    exchangePct: parseNum(exchange),
  });

  function edit(set: (value: string) => void) {
    return (value: string) => {
      set(value);
      markRun();
    };
  }

  function chooseLang(next: Lang) {
    setLang(next);
    rememberLang(next);
  }

  function openTier(next: "free" | "starter" | "pro") {
    const now = Date.now();
    if (now - lastTier.current > 800) {
      lastTier.current = now;
      void sendEvent({ tool: "nordic-returns-desk", event_type: "tier_click", lang, tier: next });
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
  const scoreText = score.answered === 0
    ? copy.emptyScore
    : `${copy.scoreLine(score.yes, score.total)}${score.answered < score.total ? copy.scorePending(score.total - score.answered) : ""}.`;

  function pack() {
    const quizLines = copy.questions.map((item, index) => {
      const answer = copy.answerLabel(answers[index] ?? "");
      return `${index + 1}. ${item.q} — ${answer}`;
    });
    const text = plainReport("Retur — returns & EU withdrawal desk", [
      { heading: copy.quizTitle, lines: [scoreText, ...quizLines] },
      { heading: copy.fixTitle, lines: score.todo.length ? score.todo.map((item) => `- ${item}`) : ["-"] },
      {
        heading: copy.costTitle,
        lines: [
          `${copy.orders}: ${orders}`,
          `${copy.returnRate}: ${returnPct}`,
          `${copy.aov}: ${aov}`,
          `${copy.margin}: ${margin}`,
          `${copy.returnShip}: ${returnShip}`,
          `${copy.minutes}: ${minutes}`,
          `${copy.hourly}: ${hourly}`,
          `${copy.unsellable}: ${unsellable}`,
          `${copy.exchange}: ${exchange}`,
          `${copy.yearLabel}: ${formatKr(costs.total)}`,
          `${copy.rowReturns}: ${Math.round(costs.returnsPerYear).toLocaleString("sv-SE")}`,
          `${copy.rowShip}: ${formatKr(costs.ship)}`,
          `${copy.rowLabour}: ${formatKr(costs.labour)}`,
          `${copy.rowLost}: ${formatKr(costs.lost)}`,
          `${copy.rowKept}: ${formatKr(costs.kept)}`,
        ],
      },
      { lines: [copy.costNote, copy.guidance, copy.disclaimer] },
    ]);
    return {
      name: "returns-desk-checklist.txt",
      text,
      summary: {
        lang,
        yes: score.yes,
        answered: score.answered,
        fixes: score.todo.length,
        orders: parseNum(orders),
        return_pct: parseNum(returnPct),
        yearly_cost: Math.round(costs.total),
        margin_kept: Math.round(costs.kept),
        returns_per_year: Math.round(costs.returnsPerYear),
      },
    };
  }

  return (
    <div className="wrap theme-retur">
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
          <h3 style={{ margin: "0 0 4px" }}>{copy.quizTitle}</h3>
          <p className="note" style={{ marginTop: 0 }}>{copy.quizSub}</p>
          <div id="quiz">
            {copy.questions.map((item, index) => (
              <div className="quiz-q" key={item.q}>
                <div>{item.q}</div>
                <div className="choices">
                  {(["y", "n", "u"] as const).map((value) => (
                    <label key={value}>
                      <input
                        type="radio"
                        name={`q${index}`}
                        value={value}
                        checked={answers[index] === value}
                        onChange={() => {
                          setAnswers((current) => current.map((answer, answerIndex) => (answerIndex === index ? value : answer)));
                          markRun();
                        }}
                      />
                      {value === "y" ? copy.yes : value === "n" ? copy.no : copy.unsure}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p data-testid="quiz-score" style={{ fontWeight: 600 }}>{scoreText}</p>
          {score.todo.length ? (
            <div data-testid="quiz-fixes">
              <p className="note" style={{ margin: "6px 0" }}>{copy.fixTitle}</p>
              <ol style={{ margin: 0, paddingLeft: 20, fontSize: 15 }}>
                {score.todo.map((item) => <li key={item}>{item}</li>)}
              </ol>
            </div>
          ) : null}
        </div>
        <div className="card">
          <h3 style={{ margin: "0 0 4px" }}>{copy.costTitle}</h3>
          <div className="row2">
            <NumField id="co" label={copy.orders} value={orders} onChange={edit(setOrders)} />
            <NumField id="cr" label={copy.returnRate} value={returnPct} onChange={edit(setReturnPct)} />
          </div>
          <div className="row2">
            <NumField id="ca" label={copy.aov} value={aov} onChange={edit(setAov)} />
            <NumField id="cg" label={copy.margin} value={margin} onChange={edit(setMargin)} />
          </div>
          <div className="row2">
            <NumField id="cs" label={copy.returnShip} value={returnShip} onChange={edit(setReturnShip)} />
            <NumField id="cm" label={copy.minutes} value={minutes} onChange={edit(setMinutes)} />
          </div>
          <div className="row2">
            <NumField id="ch" label={copy.hourly} value={hourly} onChange={edit(setHourly)} />
            <NumField id="cu" label={copy.unsellable} value={unsellable} onChange={edit(setUnsellable)} />
          </div>
          <NumField id="cx" label={copy.exchange} value={exchange} onChange={edit(setExchange)} />
          <div style={{ marginTop: 16 }}>
            <div className="note" style={{ margin: 0 }}>{copy.yearLabel}</div>
            <div className="big" id="cyear" data-testid="returns-year">{formatKr(costs.total)}</div>
          </div>
          <div className="scroll">
            <table style={{ marginTop: 8 }}>
              <tbody>
                <tr><td>{copy.rowReturns}</td><td className="n">{Math.round(costs.returnsPerYear).toLocaleString("sv-SE")}</td></tr>
                <tr><td>{copy.rowShip}</td><td className="n">{formatKr(costs.ship)}</td></tr>
                <tr><td>{copy.rowLabour}</td><td className="n">{formatKr(costs.labour)}</td></tr>
                <tr><td>{copy.rowLost}</td><td className="n">{formatKr(costs.lost)}</td></tr>
                <tr className="total"><td>{copy.rowKept}</td><td className="n pos">{formatKr(costs.kept)}</td></tr>
              </tbody>
            </table>
          </div>
          <p className="note">{copy.costNote}</p>
        </div>
      </div>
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
      <InlineSignup tool="nordic-returns-desk" lang={lang} title={copy.waitTitle} sub={copy.waitSub} text={signupText} build={pack} />
      <footer>
        <p>
          {copy.sourcesIntro}{" "}
          <a href="https://help.shopify.com/en/manual/compliance/legal/eu-right-of-withdrawal">Shopify Help Center: EU right of withdrawal (Directive 2023/2673, in force 19 June 2026)</a>
          {" · "}
          <a href="https://joy.so/blog/eu-withdrawal-button-shopify-apps/">Comparison of EU withdrawal-button apps</a>
          . {copy.guidance}
        </p>
        <p>{copy.disclaimer}</p>
        <p><a href="/">{copy.more}</a></p>
      </footer>
      <TierModal
        tool="nordic-returns-desk"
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
