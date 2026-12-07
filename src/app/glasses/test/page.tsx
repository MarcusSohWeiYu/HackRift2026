import type { Metadata } from "next";
import { GlassesSimulator } from "@/components/glasses/GlassesSimulator";

export const metadata: Metadata = { title: "Test bench · Voca" };

/** Drawn scenes, typed speech and Nod/Shake buttons: tests the pipeline with no camera or glasses. */
export default function TestBenchPage() {
  return <GlassesSimulator bench />;
}
