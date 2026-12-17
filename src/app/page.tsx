import type { Metadata } from "next";
import { ThemeToggle } from "@/components/theme";

export const metadata: Metadata = {
  title: "Seller checks",
  description: "Three free calculators for small EU and Nordic stores: landed cost, marketplace profit, and returns.",
};

const tools = [
  {
    href: "/eu-landed-cost",
    kicker: "Landed",
    title: "EU landed-cost and margin",
    body: "See profit after the €3 duty, the €2 handling fee and VAT, and compare it with stock kept inside the EU.",
    go: "Open the checker",
  },
  {
    href: "/nordic-marketplace-profit",
    kicker: "Kanal",
    title: "Nordic marketplace profit",
    body: "Compare Tradera, CDON, Fyndiq, Amazon.se and Etsy after fees, and check the listing. In English and Swedish.",
    go: "Compare a product",
  },
  {
    href: "/nordic-returns-desk",
    kicker: "Retur",
    title: "Returns and EU withdrawal",
    body: "Check the withdrawal rules and see what returns cost a small Nordic store. In English and Swedish.",
    go: "Check a store",
  },
];

export default function HomePage() {
  return (
    <main className="wrap home">
      <header className="top">
        <div className="brand">Seller checks</div>
        <ThemeToggle />
      </header>
      <h1>Tools for small EU and Nordic stores</h1>
      <p className="lede">Three calculators you can use on their own. No account and no payment.</p>
      <div className="dir">
        {tools.map((tool) => (
          <a className="dir-card" href={tool.href} key={tool.href}>
            <p className="kicker">{tool.kicker}</p>
            <h2>{tool.title}</h2>
            <p>{tool.body}</p>
            <span className="dir-go">{tool.go}</span>
          </a>
        ))}
      </div>
      <footer>
        <p>Kanal and Retur include Swedish. Figures on each tool are estimates for planning, not tax or legal advice.</p>
      </footer>
    </main>
  );
}
