// Is the hearing step (transcribeAudio, D-028) stable? Sends each clip to step 1 twice per config and reports
// how often both transcripts are identical, and the average WER against the truth.
// Configs: the current one, + temperature 0, + a fixed seed. Calls = clips × 2 × 3, hard stop at MAX_CALLS.
// Usage: node --env-file=.env.local scripts/hear-ab.mjs <set dir> <id,id,...>
import { readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { GoogleGenAI } from "@google/genai";

const [dir, ids] = process.argv.slice(2);
if (!dir || !ids || !process.env.GEMINI_API_KEY) throw new Error("usage: node --env-file=.env.local scripts/hear-ab.mjs <set dir> <id,id,...>");
const cases = JSON.parse(readFileSync(join(dir, "cases.json"), "utf8")).filter((c) => ids.split(",").includes(c.id));
const MIME = { ".webm": "audio/webm", ".wav": "audio/wav", ".m4a": "audio/mp4", ".mp3": "audio/mpeg", ".ogg": "audio/ogg" };
const MAX_CALLS = 60;

// shortcut: the prompt is read out of gemini.ts so this can't drift from the app; the schema is copied (2 fields).
const src = readFileSync("src/lib/ai/gemini.ts", "utf8");
const PROMPT = /const TRANSCRIBE_PROMPT = `([\s\S]*?)`;/.exec(src)?.[1];
const MODEL = process.env.GEMINI_MODEL || /DEFAULT_MODEL = "([^"]+)"/.exec(src)?.[1];
if (!PROMPT || !MODEL) throw new Error("couldn't read TRANSCRIBE_PROMPT / DEFAULT_MODEL from gemini.ts");
const SCHEMA = { type: "object", properties: { transcript: { type: "string" }, wearer_fluent: { type: "boolean" } }, required: ["transcript", "wearer_fluent"] };
const CONFIGS = { current: {}, temp0: { temperature: 0 }, seed: { seed: 42 } };

// shortcut: copy of context-ab.mjs's wer(); share a module if a fourth script needs it.
const words = (t) => (t ?? "").toLowerCase().replace(/[‘’]/g, "'").split(/[^a-z']+/).filter(Boolean);
function wer(ref, hyp) {
  const r = words(ref), h = words(hyp);
  let prev = Array.from({ length: h.length + 1 }, (_, j) => j);
  for (let i = 1; i <= r.length; i++) {
    const cur = [i];
    for (let j = 1; j <= h.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (r[i - 1] === h[j - 1] ? 0 : 1));
    prev = cur;
  }
  return r.length ? prev[h.length] / r.length : h.length ? 1 : 0;
}
console.assert(wer("a b c d", "a x c") === 0.5, "wer edits");

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
let calls = 0;
async function hear(c, extra) {
  if (++calls > MAX_CALLS) throw new Error(`stopped at ${MAX_CALLS} calls`);
  const data = readFileSync(join(dir, c.audio)).toString("base64");
  try {
    const res = await ai.models.generateContent({
      model: MODEL,
      contents: [{ role: "user", parts: [{ inlineData: { mimeType: MIME[extname(c.audio)], data } }] }],
      config: { systemInstruction: PROMPT, responseMimeType: "application/json", responseJsonSchema: SCHEMA, ...extra },
    });
    return JSON.parse(res.text ?? "{}").transcript?.trim() ?? "";
  } catch (e) {
    return `ERROR ${e?.status ?? ""} ${String(e?.message ?? e).slice(0, 120)}`;
  }
}

const rows = [];
for (const c of cases) {
  const row = { id: c.id, truth: c.truth };
  for (const [name, extra] of Object.entries(CONFIGS)) row[name] = [await hear(c, extra), await hear(c, extra)];
  rows.push(row);
  console.log(c.id, Object.keys(CONFIGS).map((k) => `${k}:${row[k][0] === row[k][1] ? "same" : "diff"}`).join(" "));
}
console.log(`\nmodel ${MODEL}, ${cases.length} clips, ${calls} calls`);
for (const k of Object.keys(CONFIGS)) {
  const same = rows.filter((r) => r[k][0] === r[k][1]).length;
  const avg = rows.flatMap((r) => r[k].map((t) => wer(r.truth, t))).reduce((a, b) => a + b, 0) / (rows.length * 2);
  console.log(`${k}: identical ${same}/${rows.length}, mean WER ${(avg * 100).toFixed(0)}%, errors ${rows.flatMap((r) => r[k]).filter((t) => t.startsWith("ERROR")).length}`);
}
const out = join(dir, `hear-ab-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
writeFileSync(out, JSON.stringify(rows, null, 1));
console.log(`Saved ${out}`);
