// How well Voca understands impaired speech, audio only (no picture, no conversation).
// Usage: node scripts/eval-speech.mjs <set dir> [label] [base url]
// A set dir has cases.json ([{ id, truth }]) and <id>.webm (or clips/<id>.webm). Sets: data/datasets/torgo
// (real dysarthric speech, TORGO), data/datasets/fake (Gemini TTS told to sound dysarthric). See RESEARCH-speech.md.
// "Understood" = word error rate ≤ 25% after normalising (case, punctuation, contractions).
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [dir, label = "run", base = "http://localhost:3000"] = process.argv.slice(2);
if (!dir) throw new Error("usage: node scripts/eval-speech.mjs <set dir> [label] [base url]");
const cases = JSON.parse(readFileSync(`${dir}/cases.json`, "utf8"));
const only = process.env.ONLY?.split(",");

const CONTRACT = { "i'm": "i am", "don't": "do not", "let's": "let us", "i'd": "i would", "you'd": "you would", "i've": "i have",
  "it's": "it is", "can't": "can not", cannot: "can not", "what's": "what is", mom: "mum", tv: "tv", "t.v.": "tv", television: "tv", ok: "okay" };
const words = (t) => (t ?? "").toLowerCase().replace(/[‘’]/g, "'").split(/[^a-z'.]+/).map((w) => w.replace(/^\.+|\.+$/g, ""))
  .filter(Boolean).flatMap((w) => (CONTRACT[w] ?? w).split(" "));
export function wer(ref, hyp) {
  const r = words(ref), h = words(hyp);
  let prev = Array.from({ length: h.length + 1 }, (_, j) => j);
  for (let i = 1; i <= r.length; i++) {
    const cur = [i];
    for (let j = 1; j <= h.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (r[i - 1] === h[j - 1] ? 0 : 1));
    prev = cur;
  }
  return r.length ? prev[h.length] / r.length : h.length ? 1 : 0;
}
console.assert(wer("I'm cold, can I have a blanket?", "i am cold can i have a blanket") === 0, "wer normalise");
console.assert(wer("a b c d", "a x c") === 0.5, "wer edits");

const OK = 0.25, rows = [];
for (const c of cases) {
  if (only && !only.includes(c.id)) continue;
  const file = [`${dir}/${c.id}.webm`, `${dir}/clips/${c.id}.webm`].find(existsSync);
  const t = Date.now();
  const r = await fetch(`${base}/api/interpret`, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ audio: readFileSync(file).toString("base64"), audioMime: "audio/webm", outputLanguage: "en" }) })
    .then((x) => x.json()).catch((e) => ({ error: String(e) }));
  const texts = (r.candidates ?? []).map((x) => x.text);
  const w = texts.map((x) => wer(c.truth, x));
  const row = { id: c.id, level: c.level, truth: c.truth, heard: r.transcript_guess ?? "", top: texts[0] ?? r.error ?? r.reasoning_short,
    werHeard: wer(c.truth, r.transcript_guess), werTop: w[0] ?? 1, werBest: w.length ? Math.min(...w) : 1, auto: !!r.clear, ms: Date.now() - t };
  rows.push(row);
  const mark = row.werTop <= OK ? "✓" : row.werBest <= OK ? "~" : "✗";
  console.log(`${mark}${row.auto ? "🔊" : "  "} ${c.id} ${(row.ms / 1000).toFixed(1)}s heard ${(row.werHeard * 100).toFixed(0)}% | ${c.truth}\n      heard: ${row.heard}\n      top:   ${row.top}`);
}
const n = rows.length, pct = (k) => `${k}/${n} (${Math.round((k / n) * 100)}%)`, avg = (f) => rows.reduce((a, r) => a + f(r), 0) / n;
const s = (f) => rows.filter(f).length;
console.log(`== ${label}: understood top-1 ${pct(s((r) => r.werTop <= OK))}, in top-3 ${pct(s((r) => r.werBest <= OK))}, ` +
  `transcript ${pct(s((r) => r.werHeard <= OK))}, mean WER heard ${(avg((r) => r.werHeard) * 100).toFixed(0)}% top-1 ${(avg((r) => r.werTop) * 100).toFixed(0)}%, ` +
  `said without asking ${s((r) => r.auto)} (wrong ${s((r) => r.auto && r.werTop > OK)}), avg ${(avg((r) => r.ms) / 1000).toFixed(1)}s`);
writeFileSync(`${dir}/results-${label}.json`, JSON.stringify(rows, null, 1));
