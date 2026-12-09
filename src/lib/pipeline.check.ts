// Self-check: node --experimental-strip-types src/lib/pipeline.check.ts
import assert from "node:assert/strict";
import type { InterpretResult } from "./types";

// The ".ts" suffix is needed by node but rejected by tsc, so import it dynamically and type it.
const { initialState, reducer }: typeof import("./pipeline") = await import("./pipeline" + ".ts");

const card = (text: string) => ({ text, icon: "", confidence: 0.5 });
const final = (n: number) => ({ candidates: [card("A"), card("B"), card("C")].slice(0, n), urgency: "none", reasoning_short: "" }) as unknown as InterpretResult;
const start = reducer(initialState(), { type: "captured" });
const { run } = start;

// One half-written card: still thinking.
let s = reducer(start, { type: "partial", run, result: { candidates: [card("A")] } });
assert.equal(s.phase, "analysing");
// Second card started: the first is finished and shows at once, but the second can't be answered yet.
s = reducer(s, { type: "partial", run, result: { candidates: [card("A"), card("B")] } });
assert.equal(s.phase, "confirming");
assert.equal(s.streaming, true);
// No on card 1 while card 2 streams: moves on, but Yes on the half-written card 2 does nothing.
s = reducer(reducer(s, { type: "no" }), { type: "advance" });
assert.equal(s.index, 1);
assert.equal(reducer(s, { type: "yes" }).phase, "confirming");
// The final result keeps the wearer's place and makes card 2 answerable.
s = reducer(s, { type: "result", run, result: final(3), tts: [] });
assert.equal(s.streaming, false);
assert.equal(s.index, 1);
assert.equal(reducer(s, { type: "yes" }).spoken?.text, "B");

// Yes on card 1 before the rest arrive: the late result doesn't undo it.
let y = reducer(reducer(start, { type: "partial", run, result: { candidates: [card("A"), card("B")] } }), { type: "yes" });
assert.equal(y.spoken?.text, "A");
y = reducer(y, { type: "result", run, result: final(3), tts: [] });
assert.equal(y.phase, "speaking");

// No past the end while streaming, and only 2 cards came: "No match".
let n = reducer(start, { type: "partial", run, result: { candidates: [card("A"), card("B")] } });
n = reducer(reducer(n, { type: "no" }), { type: "advance" });
n = reducer(n, { type: "result", run, result: final(1), tts: [] });
assert.equal(n.exhausted, true);
console.log("pipeline: ok");

// A new turn, retry or reset keeps "a companion phone is connected", or the laptop starts speaking too.
const withPhone = reducer(initialState(), { type: "companion", on: true });
for (const a of [{ type: "captured" }, { type: "retry" }, { type: "reset" }] as const) assert.equal(reducer(withPhone, a).companion, true);
console.log("companion kept: ok");
