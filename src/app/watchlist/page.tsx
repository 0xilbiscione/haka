import type { Metadata } from "next";
import { Watchlist } from "@/components/Watchlist";
import { PageTransition } from "@/components/motion";

export const metadata: Metadata = {
  title: "Pantauan",
  description: "Daftar pantauan saham BEI Anda dengan harga, perubahan, dan sinyal teknikal terbaru.",
  alternates: { canonical: "/watchlist" },
  robots: { index: false, follow: true },
};

export default function WatchlistPage() {
  return (
    <PageTransition>
      <Watchlist />
    </PageTransition>
  );
}
