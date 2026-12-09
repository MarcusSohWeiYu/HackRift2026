import type { Lang } from "@/lib/types";

// The one place that speaks. Order: this phone's saved copy of the sentence, then the server's
// Gemini (or ElevenLabs) voice, then the phone's built-in voice when the cloud one is missing,
// fails or is too slow. Only confirmed sentences reach here; the wearer's own speech is never saved.

/** Saved sentences on this phone (Cache Storage); the oldest go first. */
const CACHE = "voca-voice-2"; // -2: louder voice (D-053), so quiet copies saved earlier aren't replayed
const CACHE_MAX = 50;

let audioEl: HTMLAudioElement | null = null;
const el = () => (audioEl ??= new Audio());

function notAllowed(message: string) {
  const err = new Error(message);
  err.name = "NotAllowedError";
  return err;
}

/** Plays a blob; resolves true when it played to the end, false when it failed. Rejects when the browser blocks sound. */
function play(blob: Blob): Promise<boolean> {
  const a = el();
  const src = URL.createObjectURL(blob);
  return new Promise<boolean>((resolve, reject) => {
    const finish = (ok: boolean) => {
      a.onended = a.onerror = null;
      resolve(ok);
    };
    a.onended = () => finish(true);
    a.onerror = () => finish(false);
    a.src = src;
    a.play().catch((e: DOMException) => (e.name === "NotAllowedError" ? reject(notAllowed("Audio blocked")) : finish(false)));
  }).finally(() => URL.revokeObjectURL(src));
}

/** The best English voice on this device: a downloaded Premium voice, then Enhanced, then the default. */
function deviceVoice() {
  const rank = (v: SpeechSynthesisVoice) => (/premium/i.test(v.voiceURI + v.name) ? 2 : /enhanced/i.test(v.voiceURI + v.name) ? 1 : 0);
  const en = speechSynthesis.getVoices().filter((v) => v.lang.replace("_", "-").startsWith("en"));
  return en.sort((a, b) => rank(b) - rank(a) || Number(b.lang.endsWith("US")) - Number(a.lang.endsWith("US")))[0];
}

function builtIn(text: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!("speechSynthesis" in window) || !text) return reject(new Error("No voice available on this device"));
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    const v = deviceVoice();
    if (v) u.voice = v;
    u.onend = () => resolve();
    u.onerror = (e) => (e.error === "not-allowed" ? reject(notAllowed("Audio blocked")) : resolve());
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  });
}

// Cache Storage needs https or localhost; anywhere else these quietly do nothing.
const cacheKey = (voice: string, lang: Lang, text: string) => `/voca-voice/${encodeURIComponent(`${voice}|${lang}|${text}`)}`;
async function fromCache(key: string) {
  try {
    return (await (await caches.open(CACHE)).match(key))?.blob();
  } catch {}
}
async function save(key: string, blob: Blob) {
  try {
    const c = await caches.open(CACHE);
    await c.put(key, new Response(blob, { headers: { "content-type": blob.type } }));
    const keys = await c.keys();
    for (const k of keys.slice(0, Math.max(0, keys.length - CACHE_MAX))) await c.delete(k);
  } catch {}
}
/** "Clear saved voice" on the companion. */
export async function clearSavedVoice() {
  try {
    await caches.delete(CACHE);
  } catch {}
}

/**
 * Speak the confirmed sentence; resolves when it ends. Throws NotAllowedError when the
 * browser blocks sound until a click (show an "Enable sound" button and call again from it).
 * `waitMs`: how long to wait for the cloud voice before the built-in voice speaks; 0 = don't fetch it.
 */
export async function speak(s: { text: string; lang: Lang; audioUrl?: string }, waitMs = 1500): Promise<void> {
  const k = typeof Audio === "undefined" ? null : silentLoop();
  void k?.play().catch(() => {});
  try {
    await speakNow(s, waitMs);
  } finally {
    k?.pause();
  }
}

// iPhone's silent switch mutes Web Audio (the streamed voice) and the built-in voice, but not <audio>.
// A silent <audio> loop playing alongside moves the page to the media channel, so Voca is heard in silent mode.
let loop: HTMLAudioElement | null = null;
function silentLoop() {
  if (loop) return loop;
  const n = 4000; // 0.5 s of 8 kHz 8-bit silence
  const b = new Uint8Array(44 + n).fill(128, 44);
  const v = new DataView(b.buffer);
  const tag = (o: number, t: string) => [...t].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
  tag(0, "RIFF");
  v.setUint32(4, 36 + n, true);
  tag(8, "WAVE");
  tag(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, 8000, true);
  v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  tag(36, "data");
  v.setUint32(40, n, true);
  loop = new Audio(URL.createObjectURL(new Blob([b], { type: "audio/wav" })));
  loop.loop = true;
  return loop;
}

async function speakNow(s: { text: string; lang: Lang; audioUrl?: string }, waitMs: number): Promise<void> {
  const voice = s.audioUrl ? new URL(s.audioUrl, location.href).searchParams.get("v") : null;
  const key = voice && s.text ? cacheKey(voice, s.lang, s.text) : null;
  let blob = key ? await fromCache(key) : undefined;
  if (!blob && s.audioUrl && waitMs > 0) {
    const r = await playStream(`${s.audioUrl}&stream=1`, waitMs);
    if (r === true) return;
    if (r) {
      blob = r;
      if (key) void save(key, blob);
    }
  }
  if (blob && (await play(blob))) return;
  await builtIn(s.text);
}

// Streamed Gemini voice: 16-bit PCM chunks scheduled back to back on Web Audio as they arrive.
let ctx: AudioContext | null = null;
const live = new Set<AudioBufferSourceNode>();
const audioCtx = () => (ctx ??= new AudioContext());

/**
 * Fetches the cloud voice. Streamed PCM (Gemini) is played as it arrives: true once played. A whole file
 * (ElevenLabs) comes back as a Blob to play. False when nothing came within `waitMs`.
 */
async function playStream(url: string, waitMs: number): Promise<boolean | Blob> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), waitMs);
  let t = 0;
  let ac: AudioContext;
  try {
    const res = await fetch(url, { signal: abort.signal });
    if (!res.ok || !res.body) return false;
    if (!/l16/.test(res.headers.get("content-type") ?? "")) return await res.blob();
    if (typeof AudioContext === "undefined") return false;
    ac = audioCtx();
    if (ac.state !== "running") await Promise.race([ac.resume(), new Promise((r) => setTimeout(r, 300))]);
    if (ac.state !== "running") throw notAllowed("Audio blocked");
    const rate = Number(/rate=(\d+)/.exec(res.headers.get("content-type")!)?.[1] ?? 24000);
    const reader = res.body.getReader();
    let carry = new Uint8Array(0);
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      clearTimeout(timer); // audio is flowing: no more deadline
      const bytes = new Uint8Array(carry.length + value.length);
      bytes.set(carry);
      bytes.set(value, carry.length);
      const n = bytes.length >> 1;
      carry = bytes.slice(n * 2);
      if (!n) continue;
      const view = new DataView(bytes.buffer, 0, n * 2);
      const buf = ac.createBuffer(1, n, rate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < n; i++) ch[i] = view.getInt16(i * 2, true) / 32768;
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.connect(ac.destination);
      src.onended = () => live.delete(src);
      live.add(src);
      // A small lead on the first chunk (and after a stall) so the next chunk arrives before this one ends.
      t = Math.max(t, ac.currentTime + 0.25);
      src.start(t);
      t += n / rate;
    }
  } catch (e) {
    if ((e as Error).name === "NotAllowedError") throw e;
    if (!t) return false; // nothing arrived in time: the built-in voice speaks instead
  } finally {
    clearTimeout(timer);
  }
  if (!t) return false;
  await new Promise((r) => setTimeout(r, Math.max(0, (t - ac!.currentTime) * 1000)));
  return true;
}

let unlocked = false;
let loopUnlocked = false;
/** Call from user taps until it works, so later sentences can play without one (Safari). */
export function unlockAudio() {
  // Web Audio (the streamed Gemini voice) also needs a tap on iPhone; resume only once, when it's not running.
  if (typeof AudioContext !== "undefined" && audioCtx().state !== "running") void audioCtx().resume();
  const a = el();
  if (unlocked || !a.paused) return; // never cut off a sentence that is already playing
  a.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
  a.play().then(() => (unlocked = true), () => {});
  // Unlock the silent loop too, so it can start later without a tap.
  const k = silentLoop();
  if (!loopUnlocked && k.paused) k.play().then(() => ((loopUnlocked = true), k.pause()), () => {});
  // iOS also needs one utterance from a tap before the built-in voice can speak on its own.
  if ("speechSynthesis" in window) speechSynthesis.speak(new SpeechSynthesisUtterance(""));
}

export function stopSpeaking() {
  audioEl?.pause();
  for (const src of live) src.stop();
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}
