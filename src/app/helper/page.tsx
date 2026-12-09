import type { Metadata } from "next";
import { Helper } from "@/components/helper/Helper";

export const metadata: Metadata = {
  title: "Voca helper",
  appleWebApp: { title: "Voca helper", statusBarStyle: "default" },
};

/** The helper's (carer's) phone: pick a person, fix Voca's mistakes, edit their profile. */
export default function HelperPage() {
  return <Helper />;
}
