// Self-check: node --experimental-strip-types src/lib/tts/speak.check.ts
import assert from "node:assert/strict";
// @ts-expect-error -- .ts extension needed by node's type stripping; tsconfig disallows it.
import { pickVoice } from "./speak.ts";

const v = (name: string, lang: string) => ({ name, lang });
const all = [v("Daniel", "en-GB"), v("Daniel (Enhanced)", "en-GB"), v("Samantha (Premium)", "en-US"), v("Tingting", "zh-CN")];

assert.equal(pickVoice(all, "en")?.name, "Daniel (Enhanced)", "region order wins, then quality within it");
assert.equal(pickVoice([v("Ava", "en-SG"), v("Ava (Premium)", "en-SG")], "en")?.name, "Ava (Premium)");
assert.equal(pickVoice([v("Tingting", "zh-CN")], "en"), undefined);
console.log("speak: all checks passed");
