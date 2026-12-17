import type { Metadata } from "next";
import { cookies } from "next/headers";
import { NordicPage } from "@/components/nordic-page";

export const metadata: Metadata = {
  title: "Nordic marketplace profit checker",
  description: "Compare profit on Tradera, CDON, Fyndiq, Amazon.se and Etsy, and check whether a listing is ready. English and Swedish.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const query = await searchParams;
  const jar = await cookies();
  const fromQuery = query.lang === "sv" || query.lang === "en" ? query.lang : null;
  const fromCookie = jar.get("sc_lang")?.value === "sv" ? "sv" : "en";
  return (
    <main>
      <NordicPage initialLang={fromQuery ?? fromCookie} />
    </main>
  );
}
