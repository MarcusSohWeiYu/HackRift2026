// Scores Voca on the synthetic eval set (visual ordering, conversation, multi-turn).
// Needs: `sh scripts/make-eval-set.sh`, the server running with GEMINI_API_KEY.
// Usage: node scripts/eval-set.mjs [http://localhost:3000] [label]
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const label = process.argv[3] ?? "run";
const cases = JSON.parse(readFileSync(new URL("eval-cases.json", import.meta.url), "utf8"));
const dir = new URL("../data/eval/", import.meta.url);
const b64 = (f) => readFileSync(new URL(f, dir)).toString("base64");
const hit = (text, expect) => expect.some((e) => text.toLowerCase().includes(e));

const rows = [];
for (const c of cases) {
  const img = existsSync(new URL(`${c.id}.jpg`, dir));
  const W = 768; // menu photos are scaled to 768 px wide; point is in 1920-wide coordinates
  const body = {
    audio: b64(`${c.id}.webm`),
    audioMime: "audio/webm",
    outputLanguage: "en",
    pointing: img,
    ...(img && { image: b64(`${c.id}.jpg`), point: { x: c.point[0] / 1920, y: c.point[1] / (c.menu.includes("coffeeshop") ? 1080 : 1285) } }),
    ...(c.conversation && { conversation: c.conversation }),
  };
  void W;
  const res = await fetch(`${BASE}/api/interpret`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const r = await res.json();
  if (!res.ok) throw new Error(`${c.id}: ${r.error ?? res.status}`);
  if (r.source !== "gemini") throw new Error("Got the mock: set GEMINI_API_KEY and restart.");
  const texts = (r.candidates ?? []).map((x) => x.text);
  const row = { id: c.id, mode: c.mode, top1: hit(texts[0] ?? "", c.expect), top3: texts.some((t) => hit(t, c.expect)), heard: r.transcript_guess, auto: !!r.clear, top: texts[0], conf: r.candidates?.[0]?.confidence, ms: r.latencyMs };
  rows.push(row);
  console.log(`${row.top1 ? "✓" : row.top3 ? "~" : "✗"}${row.auto ? "🔊" : "  "} ${c.id.padEnd(16)} heard ${JSON.stringify(row.heard)} → ${row.top} (${row.conf})`);
}
const by = {};
for (const r of rows) {
  const m = (by[r.mode] ??= { n: 0, top1: 0, top3: 0, ms: 0 });
  m.n++; m.top1 += r.top1; m.top3 += r.top3; m.ms += r.ms;
}
console.log("\nmode           top-1   top-3   avg s");
for (const [m, s] of Object.entries(by)) console.log(`${m.padEnd(14)} ${s.top1}/${s.n}     ${s.top3}/${s.n}     ${(s.ms / s.n / 1000).toFixed(1)}`);
const auto = rows.filter((r) => r.auto);
console.log(`\n🔊 spoken without asking (D-034): ${auto.length}/${rows.length}, of which WRONG: ${auto.filter((r) => !r.top1).length} ${auto.filter((r) => !r.top1).map((r) => r.id).join(" ")}`);
writeFileSync(new URL(`results-${label}.json`, dir), JSON.stringify({ rows, by }, null, 1));
