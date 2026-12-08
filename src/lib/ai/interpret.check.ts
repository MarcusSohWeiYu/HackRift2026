// Self-check: npx tsx src/lib/ai/interpret.check.ts
import assert from "node:assert/strict";
import { isSilence, keepHeardFirst, partnerLine } from "./interpret";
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
console.log("interpret.check: pass");
