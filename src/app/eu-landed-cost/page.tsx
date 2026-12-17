import type { Metadata } from "next";
import { EuPage } from "@/components/eu-page";

export const metadata: Metadata = {
  title: "EU landed-cost and margin checker",
  description: "See landed cost, VAT, the €3 duty, the €2 handling fee and profit per order, and compare shipping from outside the EU with stock inside the EU.",
};

export default function Page() {
  return (
    <main>
      <EuPage />
    </main>
  );
}
