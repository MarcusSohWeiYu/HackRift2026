import type { Metadata } from "next";
import { GlassesSimulator } from "@/components/glasses/GlassesSimulator";

export const metadata: Metadata = {
  title: "Glasses simulator · Voca",
  // Add to Home Screen on an iPhone opens the lens view without Safari's bars (Safari has no page fullscreen).
  appleWebApp: { title: "Voca glasses", statusBarStyle: "black-translucent" },
};

export default function GlassesPage() {
  return <GlassesSimulator />;
}
