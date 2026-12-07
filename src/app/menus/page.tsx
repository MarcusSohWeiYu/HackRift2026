import type { Metadata } from "next";
import { MenuViewer } from "./MenuViewer";

export const metadata: Metadata = { title: "Sample menus · Voca" };

/** Full-screen real Singapore menus for the phone camera to point at (demo prop). */
export default function MenusPage() {
  return <MenuViewer />;
}
