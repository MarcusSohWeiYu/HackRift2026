"use client";

import { useEffect, useState } from "react";

const LENS_L = "M130 240 Q440 205 760 240 Q790 470 690 640 Q440 760 220 650 Q100 470 130 240 Z";
const LENS_R = "M1470 240 Q1160 205 840 240 Q810 470 910 640 Q1160 760 1380 650 Q1500 470 1470 240 Z";

/** Mock-up only: darkens everything outside two lenses, like looking through the glasses. */
export function GlassesFrame() {
  // The dark rect reaches far past the viewBox so "meet" scaling leaves no gaps in any orientation.
  const outside = { x: -4000, y: -4000, width: 9600, height: 8900 };
  return (
    <svg
      aria-hidden
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid meet"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <defs>
        <mask id="voca-lenses" maskUnits="userSpaceOnUse" {...outside}>
          <rect {...outside} fill="white" />
          <path d={LENS_L} fill="black" />
          <path d={LENS_R} fill="black" />
        </mask>
      </defs>
      <rect {...outside} fill="black" fillOpacity={0.9} mask="url(#voca-lenses)" />
      <g fill="none" stroke="#1f1f1f" strokeWidth={30} strokeLinejoin="round" strokeLinecap="round">
        <path d={LENS_L} />
        <path d={LENS_R} />
        <path d="M760 285 Q800 250 840 285" />
        <path d="M130 250 L-60 225 M1470 250 L1660 225" />
      </g>
    </svg>
  );
}

/** On/off for the frame, on by default, kept on this device under `key`. */
export function useFrameToggle(key: string) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem(key) === "off") queueMicrotask(() => setOn(false));
    } catch {}
  }, [key]);
  const toggle = () =>
    setOn((was) => {
      try {
        localStorage.setItem(key, was ? "off" : "on");
      } catch {}
      return !was;
    });
  return [on, toggle] as const;
}
