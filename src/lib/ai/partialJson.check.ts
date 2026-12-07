// Self-check: node --experimental-strip-types src/lib/ai/partialJson.check.ts
import assert from "node:assert/strict";

// The ".ts" suffix is needed by node but rejected by tsc, so import it dynamically and type it.
const { parsePartialJson }: typeof import("./partialJson") = await import("./partialJson" + ".ts");

const cases: [string, unknown][] = [
  ["", undefined],
  ["{", {}],
  ['{"a":"x', { a: "x" }],
  ['{"a":"x","b', { a: "x" }],
  ['{"a":"x","b":', { a: "x" }],
  ['{"a":"x",', { a: "x" }],
  ['{"a":"x\\', { a: "x" }],
  ['{"a":"x\\u00', { a: "x" }],
  ['{"a":"say \\"hi', { a: 'say "hi' }],
  ['{"a":"kopi, {peng}', { a: "kopi, {peng}" }],
  ['{"n":0.', {}],
  ['{"n":0.78,"u":tr', { n: 0.78 }],
  ['{"c":[', { c: [] }],
  ['{"c":[{"text":"One","te', { c: [{ text: "One" }] }],
  ['{"c":[{"text":"One","confidence":0.7}],"u', { c: [{ text: "One", confidence: 0.7 }] }],
  ['{"t":"茶冰', { t: "茶冰" }],
  ['{"a":1}', { a: 1 }],
];

for (const [input, expected] of cases) assert.deepEqual(parsePartialJson(input), expected, input);

// Every prefix of a real answer parses to something or nothing, never throws.
const full = JSON.stringify({ transcript_guess: "teh peng", candidates: [{ text: "One teh peng, please.", confidence: 0.78 }], urgency: "none" });
for (let i = 0; i <= full.length; i++) parsePartialJson(full.slice(0, i));
assert.deepEqual(parsePartialJson(full), JSON.parse(full));

console.log("partialJson: all cases pass");
