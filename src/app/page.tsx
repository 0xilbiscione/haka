import { Suspense } from "react";
import { Screener } from "@/components/Screener";
import { PageTransition } from "@/components/motion";

export default function Home() {
  return (
    <PageTransition>
      <Suspense>
        <Screener />
      </Suspense>
    </PageTransition>
  );
}
