// Times each step of a real turn through a running Voca server: upload, transcript, first guess,
// all guesses, voice ready, and Yes → first audio bytes. Prints numbers only, never what was said.
// Usage: node scripts/time-turn.mjs [base url] [runs] [yes delay ms]
//   Uses the synthetic eval clips in data/eval (sh scripts/make-eval-set.sh). Needs GEMINI_API_KEY on the server.
//   Each run uses 1–2 Gemini TTS calls (10 a minute on Tier 1), so runs are spaced out.
import { readFileSync } from "node:fs";

const [BASE = "http://localhost:3000", RUNS = "4", YES_DELAY = "2000"] = process.argv.slice(2);
const IDS = ["v-lime", "v-lemontea", "v-chickenrice", "v-pineapple", "v-lychee", "v-chestnut"];
const dir = new URL("../data/eval/", import.meta.url);
const b64 = (f) => readFileSync(new URL(f, dir)).toString("base64");
const post = (path, body) => fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Calls onState for every SSE state until it returns true. */
async function watch(onState) {
  const res = await fetch(`${BASE}/api/stream?role=timing`);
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
        if (block.startsWith("event: state") && (await onState(JSON.parse(block.slice(block.indexOf("data: ") + 6))))) return;
      }
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

async function turn(id) {
  await post("/api/control", { action: "reset" });
  const body = { kind: "capture", pointing: true, image: b64(`${id}.jpg`), audio: b64(`${id}.webm`), audioMime: "audio/webm" };
  const t = {};
  let run = -1;
  let t0 = 0;
  const done = watch(async (s) => {
    if (run < 0 || s.run !== run) return false;
    const at = performance.now() - t0;
    if (s.result?.transcript_guess && t.transcript === undefined) t.transcript = at;
    if (s.result?.candidates?.[0]?.text && t.firstGuess === undefined) t.firstGuess = at;
    if (s.phase === "confirming" && t.guesses === undefined) {
      t.guesses = at;
      // The wearer reads the card, then taps Yes.
      setTimeout(async () => {
        t.yes = performance.now() - t0;
        await post("/api/confirm", { gesture: "nod", source: "dashboard" });
      }, Number(YES_DELAY));
    }
    if (s.phase === "confirming" && s.tts?.[s.index] === "ready" && t.voiceReady === undefined) t.voiceReady = at;
    if (s.phase === "speaking" && s.spoken?.audioUrl && t.speaking === undefined) {
      t.speaking = at;
      t.auto = t.yes === undefined; // spoken without a Yes (auto-speak)
      const from = performance.now();
      const res = await fetch(BASE + s.spoken.audioUrl);
      const reader = res.body.getReader();
      await reader.read();
      t.firstAudioAfterSpeaking = performance.now() - from;
      reader.cancel().catch(() => {});
      t.status = res.status;
      await post("/api/control", { action: "spoken" });
      return true;
    }
    if (s.phase === "error") return (t.error = s.error), true;
    return false;
  });
  await sleep(300); // let the stream connect
  t0 = performance.now();
  const res = await post("/api/frame", body);
  t.upload = performance.now() - t0;
  run = (await res.json()).run;
  await Promise.race([done, sleep(40_000).then(() => (t.error = "timeout"))]);
  return t;
}

const rows = [];
for (let i = 0; i < Number(RUNS); i++) {
  const id = IDS[i % IDS.length];
  const t = await turn(id);
  rows.push(t);
  const f = (v) => (v === undefined ? "  -  " : (v / 1000).toFixed(2).padStart(5));
  console.log(
    `${id.padEnd(14)} upload ${f(t.upload)}  transcript ${f(t.transcript)}  1st guess ${f(t.firstGuess)}  all guesses ${f(t.guesses)}  voice ready ${f(t.voiceReady)}  yes ${f(t.yes)}  speaking ${f(t.speaking)}  +audio ${f(t.firstAudioAfterSpeaking)}${t.auto ? "  (auto-spoken)" : ""}${t.error ? `  ERROR ${t.error}` : ""}`,
  );
  await sleep(7000); // stay under the TTS rate limit
}
const avg = (k) => {
  const v = rows.map((r) => r[k]).filter((x) => x !== undefined);
  return v.length ? (v.reduce((a, b) => a + b, 0) / v.length / 1000).toFixed(2) : "-";
};
console.log(`\naverage s (from upload start): upload ${avg("upload")}, transcript ${avg("transcript")}, first guess ${avg("firstGuess")}, all guesses ${avg("guesses")}, voice ready ${avg("voiceReady")}, speaking ${avg("speaking")}; first audio bytes after speaking starts: ${avg("firstAudioAfterSpeaking")}`);
