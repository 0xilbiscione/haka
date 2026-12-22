import type { Metadata } from "next";
import { Dividends } from "@/components/Dividends";
import { PageTransition } from "@/components/motion";

export const metadata: Metadata = {
  title: "Kalkulator Dividen Bulanan",
  description: "Pilih saham BEI dari hasil screen Haka atau cari sendiri, isi lot dan bulan bayar, lalu lihat dividen yang masuk tiap bulan dan modal yang dibutuhkan. Bukan rekomendasi.",
  alternates: { canonical: "/dividen" },
};

export default function DividendsPage() {
  return (
    <PageTransition>
      <Dividends />
    </PageTransition>
  );
}
