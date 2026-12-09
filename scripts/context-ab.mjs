// Does context help? Runs every clip twice through the same server and model: audio only, then audio +
// camera image + recent conversation. Reports top-1 / top-3 correct out of the total, average time, and failures.
// Usage: node scripts/context-ab.mjs <set dir> [base url]
// A set dir has cases.json and the clips:
//   [{ "id": "c01", "audio": "c01.m4a", "truth": "Can I have the chicken rice?",
//      "image": "menu.jpg", "pointing": false, "conversation": [{ "who": "partner", "text": "What would you like?" }] }]
//   audio: .webm .wav .m4a .mp3 .ogg; image (JPEG) and conversation are optional ("with context" sends what's there).
// "Correct" = word error rate ≤ 25% after normalising case and punctuation (same rule as eval-speech.mjs).
// Single-word cases with a "board" (word list, make-torgo-board.py): correct = the candidate contains the target
// word (digits read as words, a plural "s" dropped) and no other board word, so "Bread, please." counts.
// The truth is only used for scoring, never sent. The server's learned pairs (data/history.json) must be empty,
// so the script refuses to run otherwise (npm run reset-history).
import { readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";

const [dir, base = "http://localhost:3000"] = process.argv.slice(2);
if (!dir) throw new Error("usage: node scripts/context-ab.mjs <set dir> [base url]");
const cases = JSON.parse(readFileSync(join(dir, "cases.json"), "utf8"));
const MIME = { ".webm": "audio/webm", ".wav": "audio/wav", ".m4a": "audio/mp4", ".mp3": "audio/mpeg", ".ogg": "audio/ogg" };

// shortcut: copy of eval-speech.mjs's wer() (that file runs on import); share a module if a third script needs it.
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
console.assert(wer("Can I have the chicken rice?", "can i have the chicken rice") === 0, "wer normalise");
console.assert(wer("a b c d", "a x c") === 0.5, "wer edits");
const OK = 0.25;
const DIG = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const norm = (t) => (t ?? "").toLowerCase().replace(/\d/g, (d) => ` ${DIG[d]} `).split(/[^a-z]+/).filter(Boolean).map((w) => w.replace(/(?<=..)s$/, ""));
const boardHit = (c, hyp) => { const h = norm(hyp); return h.includes(norm(c.truth)[0]) && !c.board.some((b) => b !== c.truth && h.includes(norm(b)[0])); };
const right = (c, hyp) => (c.board ? boardHit(c, hyp) : wer(c.truth, hyp) <= OK);
console.assert(right({ truth: "bread", board: ["bread", "bed"] }, "Bread, please."), "board hit");
console.assert(!right({ truth: "bread", board: ["bread", "bed"] }, "Bed or bread?"), "board two words");
console.assert(right({ truth: "four", board: ["four", "two"] }, "4, please.") && right({ truth: "boot", board: ["boot"] }, "My boots."), "board norm");

const history = await fetch(`${base}/api/history?limit=1`).then((r) => r.json());
if (history.length) throw new Error("data/history.json on the server isn't empty: run npm run reset-history, then restart");

async function ask(c, withContext) {
  const body = { audio: readFileSync(join(dir, c.audio)).toString("base64"), audioMime: MIME[extname(c.audio)], outputLanguage: "en", pointing: false };
  if (withContext) {
    if (c.image) body.image = readFileSync(join(dir, c.image)).toString("base64");
    if (c.conversation) body.conversation = c.conversation;
    body.pointing = !!c.pointing;
  }
  const t = Date.now();
  const r = await fetch(`${base}/api/interpret`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    .then((x) => x.json())
    .catch((e) => ({ error: String(e) }));
  const texts = (r.candidates ?? []).map((x) => x.text);
  return { texts, heard: r.transcript_guess ?? "", error: r.error, ms: Date.now() - t,
    top1: texts.length > 0 && right(c, texts[0]), top3: texts.some((x) => right(c, x)) };
}

const rows = [];
for (const c of cases) {
  const row = { id: c.id, truth: c.truth, without: await ask(c, false), with: await ask(c, true) };
  rows.push(row);
  const m = (r) => (r.error ? "ERR" : r.top1 ? "1" : r.top3 ? "3" : "✗");
  console.log(`${c.id}: without ${m(row.without)}  with ${m(row.with)}`);
}

const n = rows.length;
for (const mode of ["without", "with"]) {
  const k = (f) => rows.filter((r) => f(r[mode])).length;
  const avg = rows.reduce((a, r) => a + r[mode].ms, 0) / n / 1000;
  console.log(`\n== ${mode} context: top-1 ${k((r) => r.top1)}/${n}, top-3 ${k((r) => r.top3)}/${n}, avg ${avg.toFixed(1)} s, errors ${k((r) => r.error)}`);
  for (const r of rows.filter((r) => !r[mode].top1))
    console.log(`  ✗ ${r.id} | truth: ${r.truth}\n      heard: ${r[mode].heard}\n      got:   ${r[mode].texts.join(" / ") || r[mode].error}`);
}
const out = join(dir, `context-ab-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
writeFileSync(out, JSON.stringify(rows, null, 1));
console.log(`\nSaved ${out}`);
