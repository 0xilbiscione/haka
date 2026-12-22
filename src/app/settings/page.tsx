import type { Metadata } from "next";
import { Settings } from "@/components/Settings";
import { PageTransition } from "@/components/motion";

export const metadata: Metadata = {
  title: "Pengaturan",
  description: "Atur bahasa, tema, dan sumber data Haka.",
  alternates: { canonical: "/settings" },
  robots: { index: false, follow: true },
};

export default function SettingsPage() {
  return (
    <PageTransition>
      <Settings />
    </PageTransition>
  );
}
