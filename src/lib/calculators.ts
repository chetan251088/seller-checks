export type EuInput = {
  price: number;
  vatPct: number;
  lines: number;
  cost: number;
  ship: number;
  payPct: number;
  payFixed: number;
  returnPct: number;
  returnCost: number;
  dutyPct: number;
  bulk: number;
  euShip: number;
};

export type EuRow = {
  key: string;
  label: string;
  outside: number;
  eu: number;
  paren: boolean;
};

export type EuResult = {
  lowValue: boolean;
  lines: number;
  net: number;
  vatAmount: number;
  pay: number;
  returns: number;
  dutyOutside: number;
  dutyEu: number;
  handling: number;
  profitOutside: number;
  profitEu: number;
  marginOutside: number | null;
  marginEu: number | null;
  rows: EuRow[];
  verdict: "same" | "eu" | "outside";
  diff: number;
};

export function calcEu(input: EuInput): EuResult {
  const vat = input.vatPct / 100;
  const lines = Math.max(1, Math.round(input.lines));
  const net = input.price / (1 + vat);
  const vatAmount = input.price - net;
  const pay = input.price * (input.payPct / 100) + input.payFixed;
  const returns = (input.returnPct / 100) * input.returnCost;
  const lowValue = input.price <= 150;
  const dutyOutside = lowValue ? 3 * lines : (input.dutyPct / 100) * (input.cost + input.ship);
  const handling = 2 * lines;
  const dutyEu = (input.dutyPct / 100) * (input.cost + input.bulk);
  const profitOutside = net - (input.cost + input.ship + dutyOutside + handling + pay + returns);
  const profitEu = net - (input.cost + input.bulk + dutyEu + input.euShip + pay + returns);
  const margin = (profit: number) => (net > 0 ? (profit / net) * 100 : null);
  const diff = profitEu - profitOutside;
  const verdict = Math.abs(diff) < 0.01 ? "same" : diff > 0 ? "eu" : "outside";
  const rows: EuRow[] = [
    { key: "net", label: "Revenue excl. VAT", outside: net, eu: net, paren: false },
    {
      key: "vat",
      label: `VAT to pay (${(vat * 100).toFixed(0)}%)`,
      outside: vatAmount,
      eu: vatAmount,
      paren: true,
    },
    { key: "cost", label: "Product cost", outside: -input.cost, eu: -input.cost, paren: false },
    {
      key: "ship",
      label: "Shipping",
      outside: -input.ship,
      eu: -(input.bulk + input.euShip),
      paren: false,
    },
    {
      key: "duty",
      label: lowValue ? `Customs duty (€3 × ${lines})` : "Customs duty (normal rate)",
      outside: -dutyOutside,
      eu: -dutyEu,
      paren: false,
    },
    {
      key: "handling",
      label: `EU handling fee (€2 × ${lines})`,
      outside: -handling,
      eu: 0,
      paren: false,
    },
    { key: "pay", label: "Payment fees", outside: -pay, eu: -pay, paren: false },
    { key: "returns", label: "Expected returns cost", outside: -returns, eu: -returns, paren: false },
  ];
  return {
    lowValue,
    lines,
    net,
    vatAmount,
    pay,
    returns,
    dutyOutside,
    dutyEu,
    handling,
    profitOutside,
    profitEu,
    marginOutside: margin(profitOutside),
    marginEu: margin(profitEu),
    rows,
    verdict,
    diff,
  };
}

export function euVerdict(result: EuResult, eur: (value: number) => string): string {
  if (result.verdict === "same") return "Both routes give the same profit.";
  if (result.verdict === "eu") {
    return `EU stock earns ${eur(result.diff)} more per order, about ${eur(result.diff * 100)} per 100 orders.`;
  }
  return `Shipping from outside the EU earns ${eur(-result.diff)} more per order.`;
}

export type MarketplaceId = "tradera" | "cdon" | "fyndiq" | "amazon" | "etsy";
export type FeeBase = "price" | "net" | "gross";
export type FeeTag = "verified" | "category" | "unverified";

export type MarketplaceFee = {
  id: MarketplaceId;
  name: string;
  pct: number;
  base: FeeBase;
  cap: number;
  fixed: number;
  monthly: number;
  payPct: number;
  payFixed: number;
  tag: FeeTag;
};

export const DEFAULT_MARKETPLACES: MarketplaceFee[] = [
  {
    id: "tradera",
    name: "Tradera (business)",
    pct: 8,
    base: "price",
    cap: 160,
    fixed: 0,
    monthly: 0,
    payPct: 0,
    payFixed: 0,
    tag: "verified",
  },
  {
    id: "cdon",
    name: "CDON",
    pct: 15,
    base: "gross",
    cap: 0,
    fixed: 20,
    monthly: 299,
    payPct: 0,
    payFixed: 0,
    tag: "category",
  },
  {
    id: "fyndiq",
    name: "Fyndiq",
    pct: 12.5,
    base: "net",
    cap: 0,
    fixed: 10,
    monthly: 449,
    payPct: 0,
    payFixed: 0,
    tag: "unverified",
  },
  {
    id: "amazon",
    name: "Amazon.se (Professional)",
    pct: 15,
    base: "gross",
    cap: 0,
    fixed: 0,
    monthly: 410,
    payPct: 0,
    payFixed: 0,
    tag: "category",
  },
  {
    id: "etsy",
    name: "Etsy",
    pct: 6.5,
    base: "gross",
    cap: 0,
    fixed: 2,
    monthly: 0,
    payPct: 4,
    payFixed: 3,
    tag: "verified",
  },
];

export type NordicOrder = {
  cost: number;
  ship: number;
  shipCharged: number;
  vat: number;
  units: number;
};

export function feesFor(
  market: MarketplaceFee,
  price: number,
  shipCharged: number,
  vat: number,
  units: number,
): number {
  const gross = price + shipCharged;
  let base =
    market.base === "price" ? price / (1 + vat) : market.base === "net" ? price / (1 + vat) : gross;
  if (market.id === "tradera") base = price;
  let commission = (base * market.pct) / 100;
  if (market.cap > 0) commission = Math.min(commission, market.cap);
  const pay = (gross * market.payPct) / 100 + market.payFixed;
  const monthly = units > 0 ? market.monthly / units : market.monthly;
  return commission + market.fixed + pay + monthly;
}

export function profitFor(market: MarketplaceFee, price: number, order: NordicOrder) {
  const rev = (price + order.shipCharged) / (1 + order.vat);
  const fees = feesFor(market, price, order.shipCharged, order.vat, order.units);
  return { fees, profit: rev - order.cost - order.ship - fees, rev };
}

export function suggestPrice(market: MarketplaceFee, order: NordicOrder, targetRatio: number): number | null {
  let lo = 1;
  let hi = 100000;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    const quote = profitFor(market, mid, order);
    if (quote.rev > 0 && quote.profit / quote.rev >= targetRatio) hi = mid;
    else lo = mid;
  }
  if (hi >= 99999) return null;
  return hi;
}

export type NordicRow = {
  id: MarketplaceId;
  name: string;
  tag: FeeTag;
  fees: number;
  profit: number;
  margin: number;
  targetPrice: number | null;
};

export function calcNordic(markets: MarketplaceFee[], price: number, order: NordicOrder, targetPct: number) {
  const targetRatio = targetPct / 100;
  const rows: NordicRow[] = markets.map((market) => {
    const quote = profitFor(market, price, order);
    const margin = quote.rev > 0 ? quote.profit / quote.rev : 0;
    return {
      id: market.id,
      name: market.name,
      tag: market.tag,
      fees: quote.fees,
      profit: quote.profit,
      margin,
      targetPrice: suggestPrice(market, order, targetRatio),
    };
  });
  let best: NordicRow | null = null;
  for (const row of rows) {
    if (!best || row.profit > best.profit) best = row;
  }
  return { rows, best };
}

export type ReturnsInput = {
  orders: number;
  returnPct: number;
  aov: number;
  marginPct: number;
  returnShip: number;
  minutes: number;
  hourly: number;
  unsellablePct: number;
  exchangePct: number;
};

export type ReturnsResult = {
  returnsPerYear: number;
  net: number;
  ship: number;
  labour: number;
  lost: number;
  kept: number;
  total: number;
};

export function calcReturns(input: ReturnsInput): ReturnsResult {
  const returnsPerYear = input.orders * (input.returnPct / 100) * 12;
  const net = input.aov / 1.25;
  const ship = returnsPerYear * input.returnShip;
  const labour = returnsPerYear * (input.minutes / 60) * input.hourly;
  const lost = returnsPerYear * (input.unsellablePct / 100) * net * (1 - input.marginPct / 100);
  const kept = returnsPerYear * (input.exchangePct / 100) * net * (input.marginPct / 100);
  return {
    returnsPerYear,
    net,
    ship,
    labour,
    lost,
    kept,
    total: ship + labour + lost,
  };
}

export type QuizAnswer = "" | "y" | "n" | "u";

export function scoreQuiz(answers: QuizAnswer[], fixes: string[]) {
  let yes = 0;
  let answered = 0;
  const todo: string[] = [];
  answers.forEach((answer, index) => {
    if (!answer) return;
    answered += 1;
    if (answer === "y") yes += 1;
    else todo.push(fixes[index] ?? "");
  });
  return { yes, answered, total: fixes.length, todo };
}

export function readiness(checked: boolean[]) {
  const done = checked.filter(Boolean).length;
  const firstMissing = checked.findIndex((item) => !item);
  return { done, total: checked.length, firstMissing };
}
