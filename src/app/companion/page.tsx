import type { Metadata } from "next";
import { Companion } from "@/components/companion/Companion";

export const metadata: Metadata = {
  title: "Voca companion",
  appleWebApp: { title: "Voca", statusBarStyle: "default" },
};

/** The phone on the wheelchair (D-033): mic, private check, Yes/No and the loud voice. */
export default function CompanionPage() {
  return <Companion />;
}
