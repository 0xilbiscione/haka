import type { Metadata } from "next";
import { Dividends } from "@/components/Dividends";
import { PageTransition } from "@/components/motion";
import { basketMonths, decodeBasket } from "@/lib/basket";

const TITLE = "Monthly Dividend Calculator";
const DESCRIPTION =
  "Pick IDX stocks from a Haka screen or by hand, enter lots and payment months, and see the dividends that arrive each month and the capital they need. Not a recommendation.";

type Props = { searchParams: Promise<{ p?: string | string[] }> };

// A shared basket (?p=...) gets its own title and preview card, so a link posted on X shows the basket.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const p = (await searchParams).p;
  const s = decodeBasket(typeof p === "string" ? p : null);
  const base: Metadata = { title: TITLE, description: DESCRIPTION, alternates: { canonical: "/dividen" } };
  if (!s || !s.items.length) return base;
  const year = basketMonths(s).reduce((a, v) => a + v, 0);
  const codes = s.items.map((i) => i.code);
  const title = `Dividend basket: ${codes.slice(0, 5).join(", ")}${codes.length > 5 ? ` +${codes.length - 5}` : ""}`;
  const description = `Rp ${Math.round(year).toLocaleString("id-ID")} in dividends a year across ${codes.length} IDX stock${codes.length > 1 ? "s" : ""}, month by month. Made with Haka. Not a recommendation.`;
  const image = { url: `/api/og/dividen?p=${encodeURIComponent(p as string)}`, width: 1200, height: 630, alt: title };
  return {
    ...base,
    title,
    description,
    robots: { index: false },
    openGraph: { title, description, images: [image], type: "website" },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default function DividendsPage() {
  return (
    <PageTransition>
      <Dividends />
    </PageTransition>
  );
}
