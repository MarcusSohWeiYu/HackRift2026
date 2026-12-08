// Hawker-stall demo: plays a RECORDED speech clip out loud, then sends it with a menu photo through the
// real pipeline (/api/frame, same Gemini calls as live use). The dashboard shows "Recorded clip (not live)",
// panel ② the context-free transcript, panel ③ the guess made with the menu. The presenter then nods or taps Yes.
// Nothing is hard-coded: if the clip doesn't show "transcript wrong → guess right", this script says so.
// Usage: npm run demo:order -- <clip audio> <menu.jpg> ["what they meant"] [--url http://localhost:3000]
//   Re-run it to reset and play again (it resets the session first). macOS: plays the clip with afplay.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { extname } from "node:path";

const args = process.argv.slice(2);
const u = args.indexOf("--url");
const BASE = u >= 0 ? args[u + 1] : "http://localhost:3000";
const [clip, menu, truth] = args.filter((_, i) => i !== u && i !== u + 1);
if (!clip || !menu) throw new Error('usage: npm run demo:order -- <clip audio> <menu.jpg> ["what they meant"] [--url …]');
const MIME = { ".webm": "audio/webm", ".wav": "audio/wav", ".m4a": "audio/mp4", ".mp3": "audio/mpeg", ".ogg": "audio/ogg" };
const post = (path, body) => fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const words = (t) => (t ?? "").toLowerCase().split(/[^a-z']+/).filter(Boolean).join(" ");

/** Resolves with the state once run `run` reaches "confirming" (or "error"). */
async function resultOf(run) {
  const res = await fetch(`${BASE}/api/stream?role=demo`);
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
        if (s.run >= run && (s.phase === "confirming" || s.phase === "error")) return s;
      }
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

await post("/api/control", { action: "reset" });
console.log("Playing the recorded clip…");
try {
  execFileSync("afplay", [clip], { stdio: "ignore" });
} catch {
  console.log("(couldn't play it out loud; sending anyway)");
}
const res = await post("/api/frame", {
  kind: "capture",
  pointing: false,
  image: readFileSync(menu).toString("base64"),
  audio: readFileSync(clip).toString("base64"),
  audioMime: MIME[extname(clip)] ?? "audio/webm",
  device: { id: "recorded-clip", name: "Recorded clip (not live)", simulated: false },
});
if (!res.ok) throw new Error(`frame: HTTP ${res.status} ${await res.text()}`);
const s = await resultOf((await res.json()).run);
if (s.phase === "error") throw new Error(`Voca error: ${s.error}`);

const heard = s.result?.transcript_guess ?? "";
const guesses = (s.result?.candidates ?? []).map((c) => c.text);
console.log(`\nHeard without context: ${heard}\nGuesses with the menu: ${guesses.join(" / ")}`);
if (truth) {
  const right = (t) => words(t) === words(truth);
  if (right(heard)) console.log("\n⚠ The transcript is already right: this clip does NOT show context helping.");
  else if (!guesses.some(right)) console.log("\n⚠ No guess matches what they meant: this clip does NOT show the improvement.");
  else console.log(`\n✓ Transcript wrong, guess ${guesses.findIndex(right) + 1} right. Nod or tap Yes to speak it.`);
}
