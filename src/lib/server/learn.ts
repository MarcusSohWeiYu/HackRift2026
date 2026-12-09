// Server only. Nightly learning (D-061, D-062). Opted-in users' Yes clips (audio + confirmed sentence) queue up all day;
// at 12 am (or "Skip to 12:00 am" on /learning) they go out as one batch, a new community model is trained on everyone's
// clips, each sharing user gets a personal model on top of it, and the new models go out to everyone who hasn't pinned one.
// shortcut: only "you" is a real user, and the training + word-error scores are SIMULATED; the real job is .github/workflows/nightly-train.yml.
import { promises as fs } from "node:fs";
import path from "node:path";
import type { LearnChoice, LearnClip, LearnModel, LearnNight, LearnStatus, LearnStep, LearnUser, LearnUserNight } from "@/lib/types";

const DIR = path.join(process.cwd(), "data", "learn");
const QUEUE = path.join(DIR, "queue");
const STATE = path.join(DIR, "state.json");
const VERSION = 2;
/** r2_general's first-guess WER on unseen speakers (D-060): where "you" start. */
const START_WER = 49;
/** Confirmed sentences further than this from what the model heard were reworded: don't train on them. */
const KEEP_MAX_WER = 0.4;
const YOU_MIN_CLIPS = 20; // demo: top up a quiet day with simulated clips, shown as such
const PERSONAL_MIN = 50; // new clean clips before a person's own model is retrained (~every 2-3 nights)

type Saved = { version: number; users: LearnUser[]; models: LearnModel[]; nights: LearnNight[] };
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

function fresh(): Saved {
  const users: LearnUser[] = [
    { id: "you", name: "You", share: false, choice: "personal", baseWer: START_WER, simulated: false },
    { id: "u2", name: "Aini", share: true, choice: "personal", baseWer: 56, simulated: true },
    { id: "u3", name: "Ben", share: true, choice: "community", baseWer: 44, simulated: true },
    { id: "u4", name: "Chen", share: true, choice: "personal", baseWer: 61, simulated: true },
    { id: "u5", name: "Devi", share: false, choice: "community", baseWer: 52, simulated: true },
  ];
  const base: LearnModel = { id: "r2_general", label: "r2_general (start)", kind: "base", night: 0, date: "", accepted: true, wer: Object.fromEntries(users.map((u) => [u.id, u.baseWer])) };
  return { version: VERSION, users, models: [base], nights: [] };
}
async function load(): Promise<Saved> {
  try {
    const s = JSON.parse(await fs.readFile(STATE, "utf8")) as Saved;
    if (s.version === VERSION) return s;
  } catch {}
  return fresh();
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

/** Called on every Yes. Saves only while "you" share. Never throws: learning must not break a turn. */
export async function saveConfirmed(audio: string | undefined, mime: string | undefined, said: string, heard: string | undefined) {
  try {
    if (!audio || !heard || !(await load()).users.find((u) => u.id === "you")?.share) return;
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
export async function deleteQueue() {
  await fs.rm(QUEUE, { recursive: true, force: true });
}

/** false: no such user, or the pinned model isn't one they can use. */
export async function setUser(id: string, change: { share?: boolean; choice?: LearnChoice }) {
  const s = await load();
  const u = s.users.find((x) => x.id === id);
  if (!u) return false;
  if (change.choice !== undefined) {
    const m = s.models.find((x) => x.id === change.choice);
    const ok = change.choice === "personal" || change.choice === "community" || (m?.accepted && (m.kind !== "personal" || m.owner === id));
    if (!ok) return false;
    u.choice = change.choice;
  }
  if (change.share !== undefined) u.share = change.share;
  await save(s);
  return true;
}

/** The model a user runs: the newest of their chosen kind, or the one they pinned. */
function inUse(s: Saved, u: LearnUser) {
  const newest = (ok: (m: LearnModel) => boolean) => s.models.findLast((m) => m.accepted && ok(m));
  const pinned = u.choice !== "personal" && u.choice !== "community";
  const m =
    (pinned && s.models.find((x) => x.id === u.choice)) ||
    (u.choice === "personal" && newest((x) => x.kind === "personal" && x.owner === u.id)) ||
    newest((x) => x.kind !== "personal");
  return { model: m!.id, wer: m!.wer[u.id], pinned };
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
  return { nextRunAt: nextMidnight().toISOString(), queue: await queue(), users: s.users, models: s.models, nights: s.nights, run: live.run };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const step = async (name: LearnStep, night: Partial<LearnNight>, ms: number) => {
  for (let t = 0; t <= ms; t += 250) {
    live.run = { step: name, progress: Math.min(1, t / ms), night: structuredClone(night) };
    await wait(250);
  }
};
const round = (n: number) => Math.round(n * 10) / 10;
/** Simulated: about 1 run in 6 comes out worse (and is rejected). */
const unlucky = () => Math.random() < 0.17;
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** One night for everyone. false = already running. */
export async function runNight(): Promise<boolean> {
  if (live.run) return false;
  live.run = { step: "collect", progress: 0, night: {} };
  try {
    const s = await load();
    const n = s.nights.length + 1;
    // Night n is the night after day n: simulated dates run on from tonight, one day per press.
    const d = nextMidnight();
    d.setDate(d.getDate() - 1 + (n - 1));
    const date = d.toISOString();
    const real = await queue();
    const users: LearnUserNight[] = s.users.map((u) => {
      if (!u.share) return { user: u.id, real: 0, sim: 0, kept: 0, inUse: inUse(s, u) };
      const r = u.simulated ? 0 : real.length;
      const sim = u.simulated ? 15 + Math.floor(Math.random() * 25) : Math.max(0, YOU_MIN_CLIPS - r);
      const kept = (u.simulated ? 0 : real.filter((c) => c.keep).length) + Math.round(sim * (0.8 + Math.random() * 0.1));
      return { user: u.id, real: r, sim, kept, inUse: inUse(s, u) };
    });
    const night: Partial<LearnNight> = { night: n, date, users, simulated: true };
    await step("collect", night, 1500);
    await step("filter", night, 1200);
    // Today's real clips leave the queue in one batch (one upload a night; kept per night).
    const batch = path.join(DIR, "batches", `night-${n}`);
    await fs.mkdir(batch, { recursive: true });
    for (const f of await fs.readdir(QUEUE).catch(() => [] as string[])) await fs.rename(path.join(QUEUE, f), path.join(batch, f));
    await step("upload", night, 1500);

    // Community model: trained on every sharing user's kept clips; better for everyone (by how much they share).
    const total = users.reduce((a, u) => a + u.kept, 0);
    const prevC = s.models.findLast((m) => m.accepted && m.kind !== "personal")!;
    const shift = unlucky() ? -(1 + Math.random() * 2) : (prevC.wer.you - 18) * (0.03 + 0.04 * Math.min(1, total / 120) + Math.random() * 0.02);
    const cWer = Object.fromEntries(s.users.map((u) => [u.id, round(prevC.wer[u.id] - shift * (u.share ? 1 : 0.7))]));
    const cModel: LearnModel = { id: `community-n${n}`, label: `Community · ${dayLabel(date)}`, kind: "community", night: n, date, accepted: shift > 0, wer: cWer };
    night.community = { model: cModel.id, oldWer: prevC.wer.you, newWer: cWer.you, accepted: cModel.accepted };
    await step("community", night, 3500);

    // Personal models (small LoRA adapters on the community model): not 1 per user per night. Only people who use one
    // and have PERSONAL_MIN new clean clips since their last one are retrained; everyone else keeps theirs.
    const newC = cModel.accepted ? cModel : prevC;
    const personal: LearnModel[] = [];
    for (const un of users) {
      const u = s.users.find((x) => x.id === un.user)!;
      if (!un.kept || u.choice !== "personal") continue;
      const keptOn = (x: LearnNight) => x.users.find((y) => y.user === un.user)?.kept ?? 0;
      const lastTrained = s.models.findLast((m) => m.kind === "personal" && m.owner === un.user)?.night ?? 0;
      if (s.nights.filter((x) => x.night > lastTrained).reduce((a, x) => a + keptOn(x), un.kept) < PERSONAL_MIN) continue;
      const own = s.nights.reduce((a, x) => a + keptOn(x), un.kept);
      const prevP = s.models.findLast((m) => m.accepted && m.kind === "personal" && m.owner === un.user);
      const oldWer = prevP?.wer[un.user] ?? newC.wer[un.user];
      const newWer = round(newC.wer[un.user] - 10 * (1 - Math.exp(-own / 90)) + (unlucky() ? 6 : Math.random()));
      const m: LearnModel = { id: `${un.user}-n${n}`, label: `${u.name} · ${dayLabel(date)}`, kind: "personal", owner: un.user, night: n, date, accepted: newWer < oldWer, wer: { [un.user]: newWer } };
      personal.push(m);
      un.personal = { model: m.id, oldWer, newWer, accepted: m.accepted };
    }
    await step("personal", night, 3000);
    await step("test", night, 1500);

    // Distribute: everyone gets the newest models, except people who pinned one.
    s.models.push(cModel, ...personal);
    for (const un of users) un.inUse = inUse(s, s.users.find((u) => u.id === un.user)!);
    await step("distribute", night, 1800);
    s.nights.push(night as LearnNight);
    await save(s);
    return true;
  } finally {
    live.run = null;
  }
}

/** Back to the start: no nights, no trained models (users' share and choice reset too). */
export async function resetNights() {
  await save(fresh());
}
