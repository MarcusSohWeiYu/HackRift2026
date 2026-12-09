// Self-check: npx tsx src/lib/server/learn.check.ts
import assert from "node:assert/strict";
import { wer } from "./learn";

assert.equal(wer("I'm cold, can I have a blanket?", "i am cold can i have a blanket"), 0);
assert.equal(wer("a b c d", "a x c"), 0.5);
// Kept (≤ 0.4): close to what was heard. Reworded: far from it, never trained on.
assert.ok(wer("I want water", "i want wa ter") <= 0.4 === false); // 2 edits / 3 words
assert.ok(wer("Can I have some water", "can i have sum water") <= 0.4);
assert.ok(wer("I'd like some water, please", "water") > 0.4);
console.log("learn.check: ok");
