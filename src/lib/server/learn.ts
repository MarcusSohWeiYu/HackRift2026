// Server only. Nightly learning (D-061): with the opt-in on, every Yes saves its clip + the confirmed sentence
// to data/learn/queue. Once a day (00:00, or "Skip to 12 am" on /learning) the queue goes out as one batch.
// shortcut: the cloud training + test scores are SIMULATED (no GPU run); the real job is .github/workflows/nightly-train.yml.
import { promises as fs } from "node:fs";
import path from "node:path";
import type { LearnClip, LearnNight, LearnStatus, LearnStep } from "@/lib/types";

const DIR = path.join(process.cwd(), "data", "learn");
const QUEUE = path.join(DIR, "queue");
const STATE = path.join(DIR, "state.json");
/** r2_general's first-guess WER on unseen speakers (D-060): where the simulated curve starts. */
const START_WER = 49;
/** Confirmed sentences further than this from what the model heard were reworded: don't train on them. */
const KEEP_MAX_WER = 0.4;
const MIN_CLIPS = 30; // demo: top up a quiet day with simulated clips, shown as such

type Saved = { optIn: boolean; model: string; nights: LearnNight[] };
const g = globalThis as typeof globalThis & { __vocaLearn?: { run: LearnStatus["run"]; timer?: ReturnType<typeof setTimeout> } };
const live = (g.__vocaLearn ??= { run: null });

const CONTRACT: Record<string, string> = { "i'm": "i am", "don't": "do not", "i'd": "i would", "it's": "it is", "can't": "can not", cannot: "can not", "what's": "what is" };
const words = (t: string) =>
  t.toLowerCase().replace(/[‘’]/g, "'").split(/[^a-z']+/).filter(Boolean).flatMap((w) => (CONTRACT[w] ?? w).split(" "));
/** Word error rate of `hyp` against `ref` (0 = same words). */
export function wer(ref: string, hyp: string) {
  const r = words(ref), h = words(hyp);
  let prev = Array.from({ length: h.length + 1 }, (_, j) => j);
  for (let i = 1; i <= r.length; i++) {
    const cur = [i];
    for (let j = 1; j <= h.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (r[i - 1] === h[j - 1] ? 0 : 1));
    prev = cur;
  }
  return r.length ? prev[h.length] / r.length : h.length ? 1 : 0;
}

async function load(): Promise<Saved> {
  try {
    return JSON.parse(await fs.readFile(STATE, "utf8")) as Saved;
  } catch {
    return { optIn: false, model: process.env.VOCA_ASR_MODEL?.trim() || "r2_general", nights: [] };
  }
}
async function save(s: Saved) {
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(STATE, JSON.stringify(s, null, 2));
}

export async function queue(): Promise<LearnClip[]> {
  const files = await fs.readdir(QUEUE).catch(() => [] as string[]);
  const clips = await Promise.all(files.filter((f) => f.endsWith(".json")).map(async (f) => JSON.parse(await fs.readFile(path.join(QUEUE, f), "utf8")) as LearnClip));
  return clips.sort((a, b) => a.at.localeCompare(b.at));
}

/** Called on every Yes. Never throws: learning must not break a turn. */
export async function saveConfirmed(audio: string | undefined, mime: string | undefined, said: string, heard: string | undefined) {
  try {
    if (!audio || !heard || !(await load()).optIn) return;
    const id = `${Date.now()}`;
    const w = wer(said, heard);
    const clip: LearnClip = { id, said, heard, wer: Math.round(w * 100) / 100, keep: w <= KEEP_MAX_WER, mime: mime || "audio/webm", at: new Date().toISOString() };
    await fs.mkdir(QUEUE, { recursive: true });
    await fs.writeFile(path.join(QUEUE, `${id}.audio`), Buffer.from(audio, "base64"));
    await fs.writeFile(path.join(QUEUE, `${id}.json`), JSON.stringify(clip));
  } catch (e) {
    console.error("learn: save failed:", e instanceof Error ? e.message : String(e));
  }
}

export async function clipAudio(id: string) {
  if (!/^\d+$/.test(id)) return null;
  const clip = (await queue()).find((c) => c.id === id);
  const bytes = clip && (await fs.readFile(path.join(QUEUE, `${id}.audio`)).catch(() => null));
  return bytes ? { bytes, mime: clip.mime } : null;
}

export async function setOptIn(on: boolean) {
  const s = await load();
  await save({ ...s, optIn: on });
}
export async function deleteQueue() {
  await fs.rm(QUEUE, { recursive: true, force: true });
}

function nextMidnight() {
  const d = new Date();
  d.setHours(24, 0, 0, 0);
  return d;
}
// The 12 am timer (set again after each run). setTimeout, not cron: the Voca server is the always-on piece.
function schedule() {
  clearTimeout(live.timer);
  live.timer = setTimeout(() => void runNight().finally(schedule), nextMidnight().getTime() - Date.now());
}
if (!live.timer) schedule();

export async function status(): Promise<LearnStatus> {
  const s = await load();
  return { optIn: s.optIn, model: s.model, nextRunAt: nextMidnight().toISOString(), queue: await queue(), nights: s.nights, run: live.run };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const step = async (name: LearnStep, night: Partial<LearnNight>, ms: number) => {
  for (let t = 0; t <= ms; t += 250) {
    live.run = { step: name, progress: Math.min(1, t / ms), night };
    await wait(250);
  }
};

/** One night: batch the queue, "train" in the cloud, test, and switch only if the new model is better. false = already running. */
export async function runNight(): Promise<boolean> {
  if (live.run) return false;
  const s = await load();
  const clips = await queue();
  const kept = clips.filter((c) => c.keep).length;
  const n = s.nights.length + 1;
  const night: Partial<LearnNight> = { night: n, at: new Date().toISOString(), realClips: clips.length, simClips: Math.max(0, MIN_CLIPS - clips.length) };
  live.run = { step: "collect", progress: 0, night };
  try {
    await step("collect", night, 1500);
    night.kept = kept + Math.round(night.simClips! * 0.85);
    await step("filter", night, 1500);
    // The day's batch leaves the queue in one go (one upload a day, and what was sent is kept per night).
    const batch = path.join(DIR, "batches", `night-${n}`);
    await fs.mkdir(batch, { recursive: true });
    for (const f of await fs.readdir(QUEUE).catch(() => [] as string[])) await fs.rename(path.join(QUEUE, f), path.join(batch, f));
    await step("upload", night, 2000);
    await step("train", night, 6000);
    const oldWer = s.nights.findLast((x) => x.accepted)?.newWer ?? START_WER;
    // Simulated: gains shrink as it learns; about 1 night in 5 comes out worse (and is rejected).
    const worse = n > 1 && Math.random() < 0.2;
    const gain = worse ? -(1 + Math.random() * 2) : Math.max(0.5, (oldWer - 18) * (0.08 + Math.random() * 0.06));
    night.oldWer = oldWer;
    night.newWer = Math.round((oldWer - gain) * 10) / 10;
    await step("test", night, 2000);
    night.accepted = night.newWer < oldWer;
    night.model = night.accepted ? `you-v${s.nights.filter((x) => x.accepted).length + 1}` : s.model;
    night.simulated = true;
    await step("decide", night, 1500);
    await save({ ...s, model: night.model!, nights: [...s.nights, night as LearnNight] });
    return true;
  } finally {
    live.run = null;
  }
}

export async function resetNights() {
  const s = await load();
  await save({ ...s, model: process.env.VOCA_ASR_MODEL?.trim() || "r2_general", nights: [] });
}
