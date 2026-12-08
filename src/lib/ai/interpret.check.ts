// Self-check: npx tsx src/lib/ai/interpret.check.ts
import assert from "node:assert/strict";
import { asSaid, isSilence, looksBroken, keepHeardFirst, partnerLine, tidy } from "./interpret";
import type { InterpretResult } from "@/lib/types";

const r = { candidates: [{ text: "Can I have this lime juice, please?", icon: "", confidence: 0.8 }, { text: "Can I have this?", icon: "", confidence: 0.2 }] } as InterpretResult;
keepHeardFirst(r, "can I have this");
assert.equal(r.candidates[0].text, "Can I have this?");
assert.equal(r.candidates[0].confidence, 0.8);
keepHeardFirst(r, "something else");
assert.equal(r.candidates[0].text, "Can I have this?");
for (const t of ["", "  ", "<noise>", "[silence]", "(inaudible)", "Background noise."]) assert.ok(isSilence(t), t);
for (const t of ["no", "teh peng", "noise please"]) assert.ok(!isSilence(t), t);
assert.equal(partnerLine("Partner: Hot or cold? / Wearer: co co"), "Hot or cold?");
assert.equal(partnerLine("Partner: How are you?  Wearer: fine"), "How are you?");
assert.equal(partnerLine("Can I have this?"), "");
assert.equal(tidy("what is this"), "What is this?");
assert.equal(tidy("i want water"), "I want water.");
assert.equal(tidy("Not yet!"), "Not yet!");
const v = { candidates: [{ text: "What is this thing?", icon: "❓", confidence: 0.7 }] } as InterpretResult;
asSaid(v, "what is this");
assert.deepEqual(v.candidates.map((c) => c.text), ["What is this?", "What is this thing?"]);
assert.equal(v.candidates[0].confidence, 0.9);
assert.ok(looksBroken("10. 10."));
assert.ok(looksBroken("lie... joo"));
assert.ok(!looksBroken("What is this"));
console.log("interpret.check: pass");
