// Self-check: node --experimental-strip-types src/lib/glasses/imuGesture.check.ts
import assert from "node:assert/strict";
import type { ImuSample } from "../types";

// The ".ts" suffix is needed by node but rejected by tsc, so import it dynamically and type it.
const { classifyGesture, createGestureDetector }: typeof import("./imuGesture") = await import("./imuGesture" + ".ts");

// Same numbers as config.imu (kept literal so this file runs without the @/ alias).
const th = {
  nodPeakDps: 60,
  shakePeakDps: 60,
  crossAxisRatio: 0.5,
  windowMs: 1500,
  candidateDebounceMs: 600,
  gestureLockMs: 1000,
  pitchSign: 1,
} as const;

const HZ = 50;
let seed = 1;
const noise = (amp: number) => {
  seed = (seed * 16807) % 2147483647;
  return ((seed / 2147483647) * 2 - 1) * amp;
};

/** ms of samples where pitch/yaw follow f(t in seconds), plus ±3 deg/s noise. */
function synth(ms: number, f: (s: number) => { pitch?: number; yaw?: number }, t0 = 0): ImuSample[] {
  const out: ImuSample[] = [];
  for (let i = 0; i < (ms / 1000) * HZ; i++) {
    const s = i / HZ;
    const v = f(s);
    out.push({ t: t0 + s * 1000, pitch: (v.pitch ?? 0) + noise(3), yaw: (v.yaw ?? 0) + noise(3), roll: noise(3) });
  }
  return out;
}

// Nod: head down then up over 0.6 s, peak 120 deg/s.
const nod = synth(600, (s) => ({ pitch: 120 * Math.sin((2 * Math.PI * s) / 0.6) }));
// Shake: left, right, left (1.5 cycles in 1.2 s).
const shake = synth(1200, (s) => ({ yaw: -120 * Math.sin((2 * Math.PI * 1.5 * s) / 1.2) }));
const idle = synth(1500, () => ({}));
// One look to the side and back: one sign change only.
const glance = synth(800, (s) => ({ yaw: 100 * Math.sin((2 * Math.PI * s) / 0.8) }));
// Diagonal motion: pitch and yaw equally strong.
const diagonal = synth(600, (s) => ({ pitch: 120 * Math.sin((2 * Math.PI * s) / 0.6), yaw: 110 * Math.sin((2 * Math.PI * s) / 0.6) }));

assert.equal(classifyGesture(nod, th), "nod");
assert.equal(classifyGesture(shake, th), "shake");
assert.equal(classifyGesture(idle, th), null);
assert.equal(classifyGesture(glance, th), null);
assert.equal(classifyGesture(diagonal, th), null);
// Only head-up first, no return: not a nod.
assert.equal(classifyGesture(synth(300, () => ({ pitch: -100 })), th), null);
// pitchSign flips the axis: an up-then-down nod counts when the glasses report the other sign.
assert.equal(classifyGesture(nod.map((s) => ({ ...s, pitch: -s.pitch })), { ...th, pitchSign: -1 }), "nod");

/** Feed samples in 100 ms batches like the glasses do; return gestures seen. */
function feed(d: ReturnType<typeof createGestureDetector>, samples: ImuSample[], now0: number) {
  const seen: string[] = [];
  for (let i = 0; i < samples.length; i += 5) {
    const g = d.push(samples.slice(i, i + 5), now0 + samples[i].t);
    if (g) seen.push(g);
  }
  return seen;
}

// Disarmed: nothing.
const d = createGestureDetector(th);
assert.deepEqual(feed(d, nod, 0), []);
// Armed: a nod during the debounce is ignored, the same nod after it fires once.
d.arm(0);
assert.deepEqual(feed(d, nod, 0), []);
assert.deepEqual(feed(d, nod, 1000), ["nod"]);
// Locked for 1 s after a gesture.
assert.deepEqual(feed(d, synth(600, (s) => ({ pitch: 120 * Math.sin((2 * Math.PI * s) / 0.6) }), 2000), 0), []);
// Idle noise while armed: nothing.
d.arm(10_000);
assert.deepEqual(feed(d, synth(3000, () => ({}), 20_000), -9000), []);
assert.deepEqual(feed(d, synth(1200, (s) => ({ yaw: -120 * Math.sin((2 * Math.PI * 1.5 * s) / 1.2) }), 30_000), -19_000), ["shake"]);

console.log("imuGesture: all checks passed");
