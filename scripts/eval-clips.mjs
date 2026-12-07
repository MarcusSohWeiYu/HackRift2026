// Runs the APROCSA question -> reply clips through Voca's real interpreter and prints what it understood.
// Needs: the clips (python3 scripts/make-aprocsa-clips.py), GEMINI_API_KEY in .env.local, and `npm start`.
// Usage: node scripts/eval-clips.mjs [http://localhost:3000]
import { readFileSync, writeFileSync } from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const DIR = new URL("../data/datasets/aprocsa/", import.meta.url);
const clips = JSON.parse(readFileSync(new URL("clips.json", DIR), "utf8"));
const results = [];

for (const c of clips) {
  const res = await fetch(`${BASE}/api/interpret`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      audio: readFileSync(new URL(c.file, DIR)).toString("base64"),
      audioMime: "audio/wav",
      pointing: false,
      outputLanguage: "en",
    }),
  });
  const r = await res.json();
  if (!res.ok) throw new Error(`${c.id}: ${r.error ?? res.status}`);
  if (r.source !== "gemini") throw new Error("Got the mock, not Gemini: set GEMINI_API_KEY in .env.local and restart the server.");
  const top = r.candidates?.[0];
  results.push({ id: c.id, partner: c.partner, wearerActual: c.wearer, heard: r.transcript_guess, top: top?.text, confidence: top?.confidence, all: r.candidates?.map((x) => x.text), latencyMs: r.latencyMs });
  console.log(`\n${c.id}  partner: ${c.partner}\n      actual: ${c.wearer}\n       heard: ${r.transcript_guess}\n   suggested: ${top?.text} (${top?.confidence})  [${r.latencyMs} ms]`);
}
writeFileSync(new URL("eval-results.json", DIR), JSON.stringify(results, null, 1));
console.log(`\nSaved ${results.length} results to data/datasets/aprocsa/eval-results.json`);
