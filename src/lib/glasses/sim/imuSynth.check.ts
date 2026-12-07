// Self-check for the synthetic gestures.
// Run: node --experimental-strip-types src/lib/glasses/sim/imuSynth.check.ts
import assert from "node:assert/strict";
// @ts-expect-error TS5097: node's type stripping needs the .ts extension; tsconfig does not allow it.
import { GESTURE_MS, gestureRate, idleNoise } from "./imuSynth.ts";

const HZ = 50;
const sample = (kind: "nod" | "shake") => {
  const out: { pitch: number; yaw: number; roll: number }[] = [];
  for (let ms = 0; ms <= GESTURE_MS[kind]; ms += 1000 / HZ) out.push(gestureRate(kind, ms));
  return out;
};
const signChanges = (xs: number[], floor: number) => {
  const signs = xs.filter((x) => Math.abs(x) > floor).map(Math.sign);
  return signs.filter((s, i) => i > 0 && s !== signs[i - 1]).length;
};

const nod = sample("nod");
const pitch = nod.map((s) => s.pitch).filter((p) => Math.abs(p) > 20);
const maxPitch = Math.max(...nod.map((s) => s.pitch));
const maxNodYaw = Math.max(...nod.map((s) => Math.abs(s.yaw)));
assert.ok(pitch[0] > 0, "nod starts nose-down (pitch > 0)");
assert.ok(pitch[pitch.length - 1] < 0, "nod ends coming back up (pitch < 0)");
assert.ok(maxPitch > 100 && maxPitch < 140, `nod pitch peak ~120, got ${maxPitch.toFixed(1)}`);
assert.ok(maxNodYaw < 0.5 * maxPitch, "nod yaw stays small");

const shake = sample("shake");
const yaw = shake.map((s) => s.yaw);
const maxYaw = Math.max(...yaw.map(Math.abs));
const maxShakePitch = Math.max(...shake.map((s) => Math.abs(s.pitch)));
assert.ok(signChanges(yaw, 20) >= 2, `shake yaw changes sign >= 2 times, got ${signChanges(yaw, 20)}`);
assert.ok(maxYaw > 120 && maxYaw < 180, `shake yaw peak ~150, got ${maxYaw.toFixed(1)}`);
assert.ok(maxShakePitch < 0.5 * maxYaw, "shake pitch stays small");

for (let t = 0; t < 10000; t += 20) {
  const n = idleNoise(t);
  assert.ok(Math.abs(n.pitch) <= 3 && Math.abs(n.yaw) <= 3 && Math.abs(n.roll) <= 3, "idle noise within ±3 deg/s");
}

console.log(
  `ok: nod pitch peak ${maxPitch.toFixed(0)} deg/s, shake yaw peak ${maxYaw.toFixed(0)} deg/s, ` +
    `${signChanges(yaw, 20)} yaw sign changes`,
);
