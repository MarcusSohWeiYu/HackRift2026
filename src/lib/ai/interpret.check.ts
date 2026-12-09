// Self-check: npx tsx src/lib/ai/interpret.check.ts
import assert from "node:assert/strict";
import { applyFix, asSaid, INTERPRET_FAILED, SYSTEM_ERRORS, systemError, isSilence, looksBroken, keepHeardFirst, partnerLine, tidy } from "./interpret";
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
const f = { candidates: [{ text: "One teh peng, please.", icon: "🧋", confidence: 0.6 }, { text: "Water, please.", icon: "💧", confidence: 0.3 }], clear: true } as InterpretResult;
applyFix(f, "Wah... tah", { "wah tah": "Water, please." });
assert.deepEqual(f.candidates.map((c) => [c.text, c.icon]), [["Water, please.", "💧"], ["One teh peng, please.", "🧋"]]);
assert.equal(f.clear, false);
applyFix(f, "something else", { "wah tah": "Tea." });
assert.equal(f.candidates[0].text, "Water, please.");
console.log("interpret.check: pass");

// Gemini failures are blamed on Voca, never the speaker; credits/key problems say so.
const apiErr = (status: number, message: string) => Object.assign(new Error(message), { status });
assert.equal(systemError(apiErr(429, "RESOURCE_EXHAUSTED")), SYSTEM_ERRORS[1]);
assert.equal(systemError(apiErr(402, "Payment required")), SYSTEM_ERRORS[1]);
assert.equal(systemError(new Error("Your prepayment credits are depleted")), SYSTEM_ERRORS[1]);
assert.equal(systemError(apiErr(400, "API key not valid. Please pass a valid API key.")), SYSTEM_ERRORS[2]);
assert.equal(systemError(apiErr(503, "overloaded")), INTERPRET_FAILED);
assert.equal(systemError(new Error("Gemini returned invalid JSON")), INTERPRET_FAILED);
