// Does Voca learn with use? (D-045) Simulates a helper's fix on /helper and checks the next try.
//   1. No fixes stored: run each FIX clip (a turn the helper then corrects), each TEST clip ("before")
//      and the no-harm clips. All with context (menu + partner line), like context-ab.mjs.
//   2. Save one fix per sentence through POST /api/patients, exactly as /helper does:
//      { [what Voca heard on the fix clip]: the sentence the person meant }.
//   3. Run each TEST clip again ("after": a DIFFERENT recording of the same sentence) and the no-harm clips.
//   4. Put the patient back as it was.
// Every turn = 2 Gemini calls. Usage: node scripts/learn-ab.mjs <order-ab dir> [base url]
// The server's history must be empty and the active patient must have no fixes (npm run reset-history).
import { readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";

const [dir, base = "http://localhost:3000"] = process.argv.slice(2);
if (!dir) throw new Error("usage: node scripts/learn-ab.mjs <order-ab dir> [base url]");
const byId = Object.fromEntries(JSON.parse(readFileSync(join(dir, "cases.json"), "utf8")).map((c) => [c.id, c]));
const MIME = { ".webm": "audio/webm", ".wav": "audio/wav", ".m4a": "audio/mp4", ".mp3": "audio/mpeg", ".ogg": "audio/ogg" };

// [fix clip, test clip]: every sentence whose clip(s) failed top-1 with context in eval-context-ab-2026-12-09-v2.json.
// Test = a clip that failed (severe where it did); fix = another level of the same sentence.
const PLAN = [
  ["k12-mod", "k12-sev"], ["k18-mod", "k18-sev"], ["k26-mod", "k26-sev"], ["k27-sev", "k27-mod"],
  ["k28-mod", "k28-sev"], ["k29-sev", "k29-mod"], ["k30-mod", "k30-sev"], ["k31-mod", "k31-sev"],
  ["k32-mod", "k32-sev"], ["k03-mod", "k03-sev"], ["k07-mod", "k07-sev"], ["k22-sev", "k22-mod"],
];
// Sentences with no fix, in a café context, to see whether fixes pull them to a fixed sentence.
const other = (id, truth) => ({ id, truth, audio: `../fake-kokoro/${id}.webm`, image: "menu-food.jpg", conversation: [{ who: "partner", text: "Anything else?" }] });
const NO_HARM = [byId["k25-mod"], byId["k25-sev"], other("k04-mod", "Can you open the window?"), other("k09-mod", "What time is it?"), other("k19-mod", "How much is this one?")];

// shortcut: copy of context-ab.mjs's wer() (that file runs on import); share a module if a fourth script needs it.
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
const OK = 0.25;

const get = (p) => fetch(`${base}${p}`).then((r) => r.json());
const post = (p, body) => fetch(`${base}${p}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());

if ((await get("/api/history?limit=1")).length) throw new Error("server history isn't empty: npm run reset-history, then restart");
const patients = await get("/api/patients");
const patient = patients.patients.find((p) => p.id === patients.active);
if (Object.keys(patient.knownSubstitutions).length) throw new Error(`patient ${patient.id} already has fixes`);

let calls = 0;
const fixedSentences = new Set(PLAN.map(([, t]) => byId[t].truth));
async function turn(c) {
  const body = { audio: readFileSync(join(dir, c.audio)).toString("base64"), audioMime: MIME[extname(c.audio)], outputLanguage: "en", pointing: false, conversation: c.conversation };
  if (c.image) body.image = readFileSync(join(dir, c.image)).toString("base64");
  calls += 2;
  const r = await post("/api/interpret", body).catch((e) => ({ error: String(e) }));
  const texts = (r.candidates ?? []).map((x) => x.text);
  return {
    id: c.id, truth: c.truth, texts, error: r.error,
    heard: (r.wearer_said || r.transcript_guess?.replace(/^.*wearer:\s*/i, ""))?.slice(0, 300) ?? "", // = Helper's "heard" (session.ts heardOf)
    top1: texts.length > 0 && wer(c.truth, texts[0]) <= OK, top3: texts.some((x) => wer(c.truth, x) <= OK),
    pulled: texts.filter((t) => [...fixedSentences].some((s) => s !== c.truth && wer(s, t) <= OK)), // turned into a fixed sentence
  };
}
const mark = (r) => (r.error ? "ERR" : r.top1 ? "1" : r.top3 ? "3" : "✗");

const out = { plan: PLAN, fixClips: [], before: [], after: [], noHarmBefore: [], noHarmAfter: [], fixes: {} };
try {
  for (const [f, t] of PLAN) {
    out.fixClips.push(await turn(byId[f]));
    out.before.push(await turn(byId[t]));
    console.log(`${t} before: ${mark(out.before.at(-1))}   (fix clip ${f}: ${mark(out.fixClips.at(-1))}, heard "${out.fixClips.at(-1).heard}")`);
  }
  for (const c of NO_HARM) out.noHarmBefore.push(await turn(c));

  for (const [i, [, t]] of PLAN.entries()) if (out.fixClips[i].heard) out.fixes[out.fixClips[i].heard] = byId[t].truth;
  const saved = await post("/api/patients", { action: "save", patient: { ...patient, knownSubstitutions: out.fixes } });
  if (!saved.ok) throw new Error(`saving fixes failed: ${JSON.stringify(saved)}`);

  for (const [, t] of PLAN) {
    out.after.push(await turn(byId[t]));
    console.log(`${t} after:  ${mark(out.after.at(-1))}  ${out.after.at(-1).texts.join(" / ")}`);
  }
  for (const c of NO_HARM) out.noHarmAfter.push(await turn(c));
} finally {
  await post("/api/patients", { action: "save", patient });
}

const k = (rows, f) => rows.filter(f).length;
const n = PLAN.length;
console.log(`\nTest clips (n = ${n}): before top-1 ${k(out.before, (r) => r.top1)}/${n}, top-3 ${k(out.before, (r) => r.top3)}/${n}` +
  ` → after top-1 ${k(out.after, (r) => r.top1)}/${n}, top-3 ${k(out.after, (r) => r.top3)}/${n}`);
const m = NO_HARM.length;
console.log(`No-harm (n = ${m}): top-1 ${k(out.noHarmBefore, (r) => r.top1)}/${m} → ${k(out.noHarmAfter, (r) => r.top1)}/${m};` +
  ` pulled to a fixed sentence: before ${k(out.noHarmBefore, (r) => r.pulled.length)}, after ${k(out.noHarmAfter, (r) => r.pulled.length)}`);
for (const r of out.noHarmAfter) console.log(`  ${r.id}: ${r.texts.join(" / ")}`);
console.log(`Gemini calls: ${calls}`);
const file = join(dir, `learn-ab-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
writeFileSync(file, JSON.stringify(out, null, 1));
console.log(`Saved ${file}`);
