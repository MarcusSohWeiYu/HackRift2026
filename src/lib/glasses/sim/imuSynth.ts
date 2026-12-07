// Synthetic gyroscope for the glasses simulator. Pure TS, no DOM, relative imports only
// (imuSynth.check.ts runs this file directly under node --experimental-strip-types).
// Sign conventions follow ImuSample in src/lib/types.ts:
// pitch > 0 nose down, yaw > 0 turning right, roll > 0 right ear to right shoulder.
import type { Gesture, Motion } from "../../types";

export type Rates = { pitch: number; yaw: number; roll: number };

export const GESTURE_MS: Record<Gesture, number> = { nod: 600, shake: 900 };

const S = Math.sin;
const PI = Math.PI;

/**
 * Head angle (degrees, relative to rest) `ms` into a gesture. Every axis starts and ends at 0,
 * so the head returns to where it was.
 * Nod: pitch 0 → 22.9° down → 0, giving a rate of +120 then -120 deg/s.
 * Shake: yaw swings right, left, right under an envelope, giving rates of about ±150 deg/s.
 */
export function gestureAngle(kind: Gesture, ms: number): Rates {
  const T = GESTURE_MS[kind];
  if (ms <= 0 || ms >= T) return { pitch: 0, yaw: 0, roll: 0 };
  const u = ms / T;
  if (kind === "nod") {
    const peakDeg = (120 * (T / 1000)) / PI; // peak rate = peakDeg·π/T = 120 deg/s
    return { pitch: peakDeg * S(PI * u) ** 2, yaw: 1.5 * S(2 * PI * u), roll: 1 * S(2 * PI * u) };
  }
  return { pitch: 1.2 * S(2 * PI * u), yaw: 16 * S(3 * PI * u) * S(PI * u), roll: 1.5 * S(4 * PI * u) };
}

/** Angular velocity (deg/s) `ms` into a gesture: the numeric derivative of gestureAngle. */
export function gestureRate(kind: Gesture, ms: number): Rates {
  const h = 1;
  const a = gestureAngle(kind, ms - h);
  const b = gestureAngle(kind, ms + h);
  const k = 1000 / (2 * h);
  return { pitch: (b.pitch - a.pitch) * k, yaw: (b.yaw - a.yaw) * k, roll: (b.roll - a.roll) * k };
}

/** Idle head: slow drift plus jitter, staying within about ±3 deg/s. */
export function idleNoise(t: number, rand: () => number = Math.random): Rates {
  const j = () => (rand() * 2 - 1) * 1.2;
  return {
    pitch: 1.5 * S(t / 700) + j(),
    yaw: 1.5 * S(t / 910 + 1) + j(),
    roll: 1.0 * S(t / 1300 + 2) + j(),
  };
}

/**
 * Head-motion summary for FrameUpload.motion: mean rates (deg/s) over `samples` (the last ~200 ms).
 * dx = yaw, dy = pitch × pitchSign (> 0 head down); direction from the dominant axis.
 */
export function motionFrom(
  samples: { pitch: number; yaw: number }[],
  imu: { stillDps: number; pitchSign: number },
): Motion {
  const n = samples.length || 1;
  const dx = samples.reduce((a, s) => a + s.yaw, 0) / n;
  const dy = (samples.reduce((a, s) => a + s.pitch, 0) / n) * imu.pitchSign;
  const r = (x: number) => Math.round(x * 10) / 10;
  const direction: Motion["direction"] =
    Math.max(Math.abs(dx), Math.abs(dy)) < imu.stillDps
      ? "still"
      : Math.abs(dx) >= Math.abs(dy)
        ? dx > 0 ? "right" : "left"
        : dy > 0 ? "down" : "up";
  return { dx: r(dx), dy: r(dy), direction };
}
