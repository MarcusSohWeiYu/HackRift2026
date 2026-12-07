import type { config } from "@/config";
import type { Gesture, ImuSample } from "@/lib/types";

// Nod / shake from the glasses gyroscope (SPEC §6.3, IMU variant). Pure: thresholds come
// from the caller (config.imu) so the self-check runs under plain node.
// Widened to number so pitchSign can be -1 (config.imu is `as const`).
export type ImuThresholds = {
  [K in keyof Pick<
    typeof config.imu,
    "nodPeakDps" | "shakePeakDps" | "crossAxisRatio" | "windowMs" | "candidateDebounceMs" | "gestureLockMs" | "pitchSign"
  >]: number;
};

/** Signs of the swings that pass `peak`, consecutive duplicates merged: [+1, -1, +1]. */
function swings(values: number[], peak: number): number[] {
  const out: number[] = [];
  for (const v of values) {
    if (Math.abs(v) < peak) continue;
    const s = Math.sign(v);
    if (out[out.length - 1] !== s) out.push(s);
  }
  return out;
}

const maxAbs = (values: number[]) => values.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

/** Classify one window of samples. Nod = head down then up; shake = yaw changes sign ≥ 2 times. */
export function classifyGesture(samples: ImuSample[], th: ImuThresholds): Gesture | null {
  if (samples.length < 3) return null;
  const pitch = samples.map((s) => s.pitch * th.pitchSign);
  const yaw = samples.map((s) => s.yaw);
  const maxPitch = maxAbs(pitch);
  const maxYaw = maxAbs(yaw);

  if (maxPitch >= th.nodPeakDps && maxYaw < th.crossAxisRatio * maxPitch) {
    const s = swings(pitch, th.nodPeakDps);
    const down = s.indexOf(1);
    if (down >= 0 && s.indexOf(-1, down + 1) > down) return "nod";
  }
  if (maxYaw >= th.shakePeakDps && maxPitch < th.crossAxisRatio * maxYaw) {
    if (swings(yaw, th.shakePeakDps).length >= 3) return "shake";
  }
  return null;
}

export type GestureDetector = {
  /** Start (or restart) listening, e.g. when a new candidate appears. Motion is ignored for candidateDebounceMs. */
  arm(now: number): void;
  disarm(): void;
  /** Feed an IMU batch. Returns a gesture once, then locks for gestureLockMs. */
  push(samples: ImuSample[], now: number): Gesture | null;
};

export function createGestureDetector(th: ImuThresholds): GestureDetector {
  let buf: ImuSample[] = [];
  let armed = false;
  let ignoreUntil = 0;

  return {
    arm(now) {
      armed = true;
      buf = [];
      ignoreUntil = Math.max(ignoreUntil, now + th.candidateDebounceMs);
    },
    disarm() {
      armed = false;
      buf = [];
    },
    push(samples, now) {
      if (!armed || now < ignoreUntil || samples.length === 0) return null;
      // Glasses clock went backwards (reconnect): start a fresh window.
      if (buf.length && samples[0].t < buf[buf.length - 1].t) buf = [];
      buf.push(...samples);
      const cutoff = buf[buf.length - 1].t - th.windowMs;
      buf = buf.filter((s) => s.t > cutoff);
      const g = classifyGesture(buf, th);
      if (g) {
        buf = [];
        ignoreUntil = now + th.gestureLockMs;
      }
      return g;
    },
  };
}
