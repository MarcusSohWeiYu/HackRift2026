// Fake dysarthric speech for testing (NOT real patients): 24 everyday sentences x 3 levels, macOS `say` + ffmpeg.
// Mimics the main signs: slow rate, pauses between words, imprecise consonants (dropped final stops,
// reduced clusters, r->w, s->sh), broken-off starts ("wa... water"), muffled and shaky voice.
// Output: data/datasets/fake/<id>.webm + cases.json. Then: node scripts/eval-speech.mjs data/datasets/fake
// (Gemini TTS was tried first and dropped: it read the style instructions aloud and smoothed out misspellings.)
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";

const OUT = "data/datasets/fake";
const S = ["Can I have some water, please?", "I need to go to the toilet.", "My back hurts a lot today.", "Can you open the window?",
  "I want to go home now.", "Please call my mum.", "I'm cold, can I have a blanket?", "Turn on the TV, please.", "What time is it?",
  "I'm hungry, can we eat soon?", "Can you help me with my jacket?", "I'd like a coffee with milk, no sugar.", "Thank you very much.",
  "Where is the bathroom?", "I don't feel well.", "Can you charge my phone?", "Let's go to the park.", "I want the chicken, not the fish.",
  "How much is this one?", "See you tomorrow.", "Can you move my chair closer to the table?", "I'm tired, I want to lie down.",
  "Is my sister coming today?", "Please don't rush me."];
const LEVELS = {
  mild: { rate: 125, pause: [0.3, 250], slur: 0, cut: 0, af: "lowpass=f=3000" },
  moderate: { rate: 100, pause: [0.7, 400], slur: 0.45, cut: 0.15, af: "lowpass=f=1700,vibrato=f=5:d=0.2" },
  severe: { rate: 80, pause: [1, 650], slur: 0.8, cut: 0.3, af: "lowpass=f=1200,vibrato=f=6:d=0.35,tremolo=f=4:d=0.3" },
};
const VOICES = ["Daniel (English (UK))", "Fred", "Samantha (English (US))", "Karen", "Rishi", "Moira", "Ralph", "Tessa"];

let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function slurWord(w, p) {
  let x = w;
  if (x.length > 3 && rnd() < p) x = x.replace(/[tdkgp]$/, "");
  if (rnd() < p) x = x.replace(/^(st|sp|sk|sm|sn)/, (m) => m[1]).replace(/^(pl|bl|cl|fl|gl|br|tr|dr|gr|cr)/, (m) => m[0]);
  if (rnd() < p * 0.6) x = x.replace(/r/g, "w");
  if (rnd() < p * 0.5) x = x.replace(/s/g, "sh");
  if (rnd() < p * 0.4) x = x.replace(/th/g, "d").replace(/v/g, "b");
  return x || w;
}
function said(text, lv) {
  return text.split(" ").map((w) => {
    const punct = w.match(/[,.?!]$/)?.[0] ?? "";
    const bare = w.replace(/[,.?!]/g, "").toLowerCase();
    let x = slurWord(bare, lv.slur);
    if (bare.length > 3 && rnd() < lv.cut) x = `${x.slice(0, 2)}... [[slnc 300]] ${x}`; // broken-off start
    return x + punct + (rnd() < lv.pause[0] ? ` [[slnc ${lv.pause[1]}]]` : "");
  }).join(" ");
}

mkdirSync(OUT, { recursive: true });
const tmp = `${OUT}/tmp.aiff`, cases = [];
for (const [i, truth] of S.entries()) for (const [name, lv] of Object.entries(LEVELS)) {
  const id = `f${String(i + 1).padStart(2, "0")}-${name.slice(0, 3)}`, voice = VOICES[(i * 3 + name.length) % VOICES.length];
  const text = said(truth, lv);
  execFileSync("say", ["-v", voice, "-r", String(lv.rate), "-o", tmp, text]);
  execFileSync("ffmpeg", ["-nostdin", "-y", "-loglevel", "error", "-i", tmp, "-af", `${lv.af},aformat=sample_rates=16000:channel_layouts=mono`,
    "-c:a", "libopus", "-b:a", "32k", `${OUT}/${id}.webm`]);
  cases.push({ id, truth, said: text, voice, level: name });
}
rmSync(tmp);
writeFileSync(`${OUT}/cases.json`, JSON.stringify(cases, null, 1));
console.log(`${cases.length} clips -> ${OUT}`);
