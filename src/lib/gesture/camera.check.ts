// Self-check: node --experimental-strip-types src/lib/gesture/camera.check.ts
import assert from "node:assert/strict";
import type { ImuSample } from "../types";

// The ".ts" suffix is needed by node but rejected by tsc, so import it dynamically and type it.
const { estimateShift, shiftToRates }: typeof import("./camera") = await import("./camera" + ".ts");
const { classifyGesture }: typeof import("./imu") = await import("./imu" + ".ts");

// Same numbers as config.imu and the simulator (kept literal so this file runs without the @/ alias).
const th = { nodPeakDps: 60, shakePeakDps: 60, crossAxisRatio: 0.5, windowMs: 1500, candidateDebounceMs: 600, gestureLockMs: 1000, pitchSign: 1 };
const W = 96, H = 54, FOV = 65, MAX = 10, FPS = 30;
const degPerPx = FOV / W;

// A smooth made-up room, defined by viewing angle (degrees) so the head can look around in it.
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const waves = Array.from({ length: 12 }, () => ({ fu: rand() * 0.6, fv: rand() * 0.6, p: rand() * 6.28 }));
const room = (u: number, v: number) => 128 + waves.reduce((s, k) => s + 10 * Math.sin(k.fu * u + k.fv * v + k.p), 0);

/** What the camera sees with the head at (yaw, pitch) degrees: nose down looks at larger v. */
function frame(yaw: number, pitch: number) {
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) out[y * W + x] = Math.max(0, Math.min(255, room(yaw + (x - W / 2) * degPerPx, pitch + (y - H / 2) * degPerPx)));
  return out;
}

// A known slide is found to a fraction of a pixel: looking 2 px right slides the picture 2 px left.
const s = estimateShift(frame(0, 0), frame(2.3 * degPerPx, -1.6 * degPerPx), W, H, MAX)!;
assert.ok(Math.abs(s.dx + 2.3) < 0.3 && Math.abs(s.dy - 1.6) < 0.3, `shift ${JSON.stringify(s)}`);
assert.equal(estimateShift(frame(0, 0), frame(0, 0), W, H, MAX), null);
// A covered lens (flat grey plus sensor noise) reports no motion.
const flat = () => Uint8Array.from({ length: W * H }, () => 100 + Math.floor(rand() * 3));
assert.deepEqual(estimateShift(flat(), flat(), W, H, MAX), { dx: 0, dy: 0 });

/** Camera samples at FPS while the head follows angle(ms) for `ms`. */
function watch(ms: number, angle: (t: number) => { yaw: number; pitch: number }): ImuSample[] {
  const out: ImuSample[] = [];
  let prev = frame(angle(0).yaw, angle(0).pitch);
  for (let t = 1000 / FPS; t <= ms; t += 1000 / FPS) {
    const a = angle(t);
    const cur = frame(a.yaw, a.pitch);
    const r = shiftToRates(estimateShift(prev, cur, W, H, MAX) ?? { dx: 0, dy: 0 }, 1000 / FPS, W, FOV);
    out.push({ t, pitch: r.pitch, yaw: r.yaw, roll: 0 });
    prev = cur;
  }
  return out;
}

const sin = Math.sin, PI = Math.PI;
// Nod like the simulator's: 22.9° down and back in 0.6 s (peak 120 deg/s).
assert.equal(classifyGesture(watch(600, (t) => ({ yaw: 0, pitch: 22.9 * sin((PI * t) / 600) ** 2 })), th), "nod");
// Shake: 16° right, left, right in 0.9 s (about 150 deg/s).
assert.equal(classifyGesture(watch(900, (t) => ({ yaw: 16 * sin((3 * PI * t) / 900) * sin((PI * t) / 900), pitch: 0 })), th), "shake");
// A slow look down and back is not a nod; a still head is nothing.
assert.equal(classifyGesture(watch(1500, (t) => ({ yaw: 0, pitch: 10 * sin((PI * t) / 1500) ** 2 })), th), null);
assert.equal(classifyGesture(watch(1500, () => ({ yaw: 0, pitch: 0 })), th), null);

console.log("cameraGesture: all checks passed");
