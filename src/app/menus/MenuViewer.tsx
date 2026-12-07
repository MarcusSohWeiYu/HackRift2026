"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize } from "lucide-react";
import { MENUS } from "./menus";

export function MenuViewer() {
  const [i, setI] = useState(0);
  const go = (d: number) => setI((v) => (v + d + MENUS.length) % MENUS.length);
  const m = MENUS[i];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "f") document.documentElement.requestFullscreen?.().catch(() => {});
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const btn = "grid size-12 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-white";
  return (
    <div className="fixed inset-0 bg-black">
      {/* eslint-disable-next-line @next/next/no-img-element -- full-bleed local photo, nothing for next/image to optimise */}
      <img src={m.src} alt={m.title} className="size-full object-contain" />
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-black/80 to-transparent p-4 text-white">
        <button className={btn} aria-label="Previous menu" onClick={() => go(-1)}>
          <ChevronLeft />
        </button>
        <button className={btn} aria-label="Next menu" onClick={() => go(1)}>
          <ChevronRight />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-medium">
            {i + 1} / {MENUS.length} · {m.title}
          </p>
          <p className="truncate text-xs text-white/60">
            Photo:{" "}
            <a href={m.source} target="_blank" rel="noopener" className="underline">
              {m.credit}
            </a>
            , Wikimedia Commons. ← → to switch, F for full screen.
          </p>
        </div>
        <button className={btn} aria-label="Full screen" onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}>
          <Maximize />
        </button>
      </div>
    </div>
  );
}
