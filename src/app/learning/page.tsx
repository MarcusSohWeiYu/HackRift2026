import type { Metadata } from "next";
import { Learning } from "@/components/learning/Learning";

export const metadata: Metadata = { title: "Voca · nightly learning" };

/** Nightly learning (D-061): confirmed clips queue up all day, and one batch trains the model at 12 am. */
export default function LearningPage() {
  return <Learning />;
}
