import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ReturnsPage } from "@/components/returns-page";

export const metadata: Metadata = {
  title: "Returns and EU withdrawal desk",
  description: "Check the EU withdrawal rules and see the yearly cost of returns for a small Nordic store. English and Swedish.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const query = await searchParams;
  const jar = await cookies();
  const fromQuery = query.lang === "sv" || query.lang === "en" ? query.lang : null;
  const fromCookie = jar.get("sc_lang")?.value === "sv" ? "sv" : "en";
  return (
    <main>
      <ReturnsPage initialLang={fromQuery ?? fromCookie} />
    </main>
  );
}
