// Live demo: plays each APROCSA clip out loud, then sends it to the running Voca server as a capture,
// so the dashboard fills in live. Prints the real last reply next to what Voca suggested.
// Usage: npm run demo:clips -- [ids...] [--short] [--open] [--url http://localhost:3000]
//   ids: participant ids (1731) or clip ids (long-1731); none = all.  --short: the 6 s clips.  --open: open the dashboard.
// Needs `npm run samples` once, the server running (`npm start`) and GEMINI_API_KEY. macOS: uses afplay.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const BASE = args[args.indexOf("--url") + 1] && flag("--url") ? args[args.indexOf("--url") + 1] : "http://localhost:3000";
const ids = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--url");
const list = flag("--short") ? "clips.json" : "clips-long.json";
const DIR = new URL("../data/datasets/aprocsa/", import.meta.url);
const all = JSON.parse(readFileSync(new URL(list, DIR), "utf8"));
const clips = ids.length ? all.filter((c) => ids.some((id) => c.id === id || c.id.endsWith(id))) : all;
if (!clips.length) throw new Error(`No clip matches ${ids.join(", ")}. Available: ${all.map((c) => c.id).join(", ")}`);
if (flag("--open")) execFileSync("open", [BASE]);
const HOLD_MS = 9000; // time to read the dashboard before the next clip
const post = (path, body) => fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Resolves with the result once the server reaches "confirming" (or "error") for a run newer than `after`. */
async function nextResult(after) {
  const res = await fetch(`${BASE}/api/stream?role=dashboard`);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) throw new Error("stream closed");
      buf += value;
      for (let i; (i = buf.indexOf("\n\n")) >= 0; ) {
        const block = buf.slice(0, i);
        buf = buf.slice(i + 2);
        if (!block.startsWith("event: state")) continue;
        const s = JSON.parse(block.slice(block.indexOf("data: ") + 6));
        if (s.run > after && (s.phase === "confirming" || s.phase === "error")) return s;
      }
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

const results = [];
for (const c of clips) {
  console.log(`\n━━ ${c.id} ━━  (${Math.round(c.endSec - c.startSec)} s of conversation)`);
  for (const t of c.turns ?? []) console.log(`   ${t.speaker.padEnd(7)} ${t.text}`);
  await post("/api/control", { action: "reset" });
  execFileSync("afplay", [new URL(c.file, DIR).pathname]); // hear it first, like being in the room
  const { run } = await (await fetch(`${BASE}/api/stream?role=dashboard`)).body
    .pipeThrough(new TextDecoderStream()).getReader().read()
    .then(({ value }) => JSON.parse(value.slice(value.indexOf("data: ") + 6).split("\n")[0]));
  const waiting = nextResult(run);
  const res = await post("/api/frame", { kind: "capture", pointing: false, audio: readFileSync(new URL(c.file, DIR)).toString("base64"), audioMime: "audio/wav" });
  if (!res.ok) throw new Error(`${c.id}: server answered ${res.status} ${await res.text()}`);
  const s = await waiting;
  if (s.result?.source !== "gemini") throw new Error("Got the mock, not Gemini: check GEMINI_API_KEY in .env.local and restart.");
  const top = s.result?.candidates?.[0];
  console.log(`\n   REAL last reply : ${c.wearer}`);
  console.log(`   Voca heard      : ${s.result?.transcript_guess}`);
  console.log(`   Voca suggests   : ${top?.text}  (confidence ${top?.confidence})`);
  results.push({ id: c.id, actual: c.wearer, heard: s.result?.transcript_guess, all: s.result?.candidates?.map((x) => [x.text, x.confidence]), latencyMs: s.result?.latencyMs });
  await sleep(HOLD_MS);
}
await post("/api/control", { action: "reset" });
writeFileSync(new URL(list.replace(".json", "-results.json"), DIR), JSON.stringify(results, null, 1));
console.log("\nDone. Results saved next to the clips.");
