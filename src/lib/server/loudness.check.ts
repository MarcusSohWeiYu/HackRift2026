// Self-check: node --experimental-strip-types src/lib/server/loudness.check.ts
import assert from "node:assert/strict";

const { louder }: typeof import("./loudness") = await import("./loudness" + ".ts");

const pcm = (xs: number[]) => {
  const b = new Uint8Array(xs.length * 2);
  const v = new DataView(b.buffer);
  xs.forEach((x, i) => v.setInt16(i * 2, Math.round(x * 32767), true));
  return b;
};
const read = (b: Uint8Array) => Array.from({ length: b.length / 2 }, (_, i) => new DataView(b.buffer, b.byteOffset).getInt16(i * 2, true) / 32768);
const rms = (xs: number[]) => Math.sqrt(xs.reduce((a, x) => a + x * x, 0) / xs.length);

// A quiet "voice" (sine at RMS ~0.035, like Gemini's output) gets much louder and never clips.
const quiet = Array.from({ length: 24000 }, (_, i) => 0.05 * Math.sin(i / 7) + 0.03 * Math.sin(i / 3));
const out = read(louder(pcm(quiet)));
assert.ok(rms(out) > 4 * rms(quiet), `rms ${rms(quiet)} → ${rms(out)}`);
assert.ok(Math.max(...out.map(Math.abs)) < 1, "no clipping");
// Shape kept: the sign of every sample is unchanged.
assert.ok(out.every((y, i) => Math.sign(y) === Math.sign(Math.round(quiet[i] * 32767))));
// Silence stays silence.
assert.deepEqual(read(louder(pcm([0, 0, 0]))), [0, 0, 0]);
console.log("loudness: all checks passed");
