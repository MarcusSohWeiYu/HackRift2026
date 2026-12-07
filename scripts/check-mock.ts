// Self-check for the mock interpreter: npx tsx scripts/check-mock.ts
import assert from "node:assert/strict";
import profileJson from "../data/profile.json";
import { mockInterpret } from "../src/lib/ai/mock";
import type { InterpretResult, Profile } from "../src/lib/types";

const profile = profileJson as Profile;

function check(r: InterpretResult) {
  assert.equal(r.source, "mock");
  assert.equal(r.candidates.length, 3);
  const c = r.candidates.map((x) => x.confidence);
  assert.ok(c[0] > c[1] && c[1] > c[2], "confidences descending");
  assert.ok(c.reduce((a, b) => a + b, 0) <= 1, "confidences sum ≤ 1");
}

const teh = mockInterpret({ speechText: "teh... peng... siew", pointing: true, profile });
check(teh);
assert.equal(teh.candidates[0].text, "One teh peng, less sweet, please.");
assert.equal(teh.candidates[0].text_zh, "一杯冰奶茶，少糖，谢谢。");
assert.equal(teh.urgency, "none");

const knee = mockInterpret({ speechText: "knee... pain", pointing: false, profile });
check(knee);
assert.equal(knee.urgency, "discomfort");
assert.equal(knee.candidates[0].text, "My knee hurts.");

const silent = mockInterpret({ pointing: false, profile });
check(silent);
assert.match(silent.transcript_guess, /mock/);
assert.equal(silent.candidates[0].text, "One teh peng, less sweet, please.");

assert.equal(mockInterpret({ speechText: "help", pointing: false, profile }).urgency, "help");
assert.equal(mockInterpret({ speechText: "kopi o kosong", pointing: false, profile }).candidates[0].text, "One kopi O kosong, please.");

console.log("check-mock: all cases pass");
