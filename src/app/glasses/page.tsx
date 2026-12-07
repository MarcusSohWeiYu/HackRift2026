import type { Metadata } from "next";
import { GlassesSimulator } from "@/components/glasses/GlassesSimulator";

export const metadata: Metadata = { title: "Glasses simulator · Voca" };

export default function GlassesPage() {
  return <GlassesSimulator />;
}
