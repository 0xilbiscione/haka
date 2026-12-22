import type { Metadata } from "next";
import { Dividends } from "@/components/Dividends";

export const metadata: Metadata = {
  title: "Kalkulator Dividen Bulanan",
  description: "Isi jumlah lot saham BEI dan lihat dividen yang masuk tiap bulan, modal yang dibutuhkan, dan bulan yang masih di bawah target. Bukan rekomendasi.",
  alternates: { canonical: "/dividen" },
};

export default function DividendsPage() {
  return <Dividends />;
}
