// Self-check: the simulator's synthesized gyro, fed through the real gesture detector, gives the right answer.
// Run: node --experimental-strip-types src/lib/glasses/sim/gesture.check.ts
import assert from "node:assert/strict";
import type { Gesture, ImuSample } from "../../types";

// The ".ts" suffix is needed by node but rejected by tsc, so import dynamically and type it.
const { GESTURE_MS, gestureRate, idleNoise, motionFrom }: typeof import("./imuSynth") = await import("./imuSynth" + ".ts");
const { createGestureDetector }: typeof import("../../gesture/imu") = await import("../../gesture/imu" + ".ts");

// Same numbers as config.imu (literal so this runs without the @/ alias).
const th = {
  nodPeakDps: 60,
  shakePeakDps: 60,
  crossAxisRatio: 0.5,
  windowMs: 1500,
  candidateDebounceMs: 600,
  gestureLockMs: 1000,
  pitchSign: 1,
  stillDps: 15,
};
const HZ = 50;
const BATCH_MS = 100;

/** Idle head from t0 to t1, with an optional gesture starting at gStart, sampled like the simulator. */
function synth(t0: number, t1: number, g?: { kind: Gesture; start: number }): ImuSample[] {
  const out: ImuSample[] = [];
  for (let t = t0; t < t1; t += 1000 / HZ) {
    const r = idleNoise(t);
    if (g) {
      const d = gestureRate(g.kind, t - g.start);
      r.pitch += d.pitch;
      r.yaw += d.yaw;
      r.roll += d.roll;
    }
    out.push({ t, ...r });
  }
  return out;
}

/** Arm at 0, play `kind` at `start`, feed 100 ms batches with now = batch end. */
function run(kind: Gesture, start: number): Gesture[] {
  const d = createGestureDetector(th);
  d.arm(0);
  const samples = synth(0, start + GESTURE_MS[kind] + 500, { kind, start });
  const seen: Gesture[] = [];
  for (let t = 0; t < samples.length * (1000 / HZ); t += BATCH_MS) {
    const g = d.push(samples.filter((s) => s.t >= t && s.t < t + BATCH_MS), t + BATCH_MS);
    if (g) seen.push(g);
  }
  return seen;
}

assert.deepEqual(run("nod", 800), ["nod"], "nod after the debounce");
assert.deepEqual(run("shake", 800), ["shake"], "shake after the debounce");
assert.deepEqual(run("nod", 0), [], "nod inside the debounce is ignored");

// Disarmed: nothing, even for a full nod.
const off = createGestureDetector(th);
assert.equal(off.push(synth(0, 1000, { kind: "nod", start: 100 }), 2000), null, "disarmed detector stays quiet");

// Motion summary: still at rest, "down" mid-nod (pitch > 0), sideways mid-shake.
assert.equal(motionFrom(synth(0, 200), th).direction, "still");
assert.equal(motionFrom(synth(100, 300, { kind: "nod", start: 0 }), th).direction, "down");
assert.ok(["left", "right"].includes(motionFrom(synth(0, 200, { kind: "shake", start: 0 }), th).direction));
assert.equal(motionFrom(synth(100, 300, { kind: "nod", start: 0 }), { ...th, pitchSign: -1 }).direction, "up");

console.log("gesture: synthesized nod → nod, shake → shake, motion summary ok");
