// Server only. Nod / shake from a camera-only glasses device (D-052): the device streams tiny grey
// frames, the server measures how the picture slides (D-024) and answers Yes / No itself, so the
// glasses board never has to run gesture code.
import { config } from "@/config";
import { createImuGestureDetector, type GestureDetector } from "@/lib/gesture";
import { estimateShift, shiftToRates } from "@/lib/gesture/camera";
import type { ImuSample } from "@/lib/types";
import { getState } from "./hub";
import { confirm } from "./session";

/** Max slide between two frames (px) and the lens field of view, as on /glasses. */
const MAX_SHIFT = 10;
const HFOV_DEG = 65;
/** Frames further apart than this (device time) don't count as a slide. */
const STALE_MS = 250;

export type GrayFrame = { t: number; gray: Uint8Array };

type Motion = { detector: GestureDetector; armKey: string | null; prev: (GrayFrame & { w: number; h: number }) | null };
const g = globalThis as typeof globalThis & { __vocaHeadMotion?: Motion };
const m = (g.__vocaHeadMotion ??= { detector: createImuGestureDetector(config.imu), armKey: null, prev: null });

/** Feeds frames in device order (t = device ms). Returns the gesture it acted on, if any. */
export async function pushGrayFrames(frames: GrayFrame[], w: number, h: number) {
  const s = getState();
  // Re-arm for every new candidate, as /glasses does; motion right after it appears is ignored.
  const armKey = s.phase === "confirming" && !s.exhausted ? `${s.run}:${s.index}` : null;
  if (armKey !== m.armKey) {
    m.armKey = armKey;
    if (armKey) m.detector.arm(Date.now());
    else m.detector.disarm();
  }

  const samples: ImuSample[] = [];
  for (const f of frames) {
    const p = m.prev;
    if (p && p.w === w && p.h === h && f.t > p.t && f.t - p.t < STALE_MS) {
      const shift = estimateShift(p.gray, f.gray, w, h, MAX_SHIFT);
      if (shift) samples.push({ t: f.t, roll: 0, ...shiftToRates(shift, f.t - p.t, w, HFOV_DEG) });
    }
    m.prev = { ...f, w, h };
  }
  const gesture = m.detector.push(samples, Date.now());
  if (gesture) await confirm(gesture);
  return gesture;
}
