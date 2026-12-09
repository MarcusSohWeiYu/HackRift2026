import type { Lang } from "@/lib/types";

// The one place that speaks. Order: this phone's saved copy of the sentence, then the server's
// Gemini (or ElevenLabs) voice, then the phone's built-in voice when the cloud one is missing,
// fails or is too slow. Only confirmed sentences reach here; the wearer's own speech is never saved.

/** How long to wait for cloud audio before using the built-in voice. */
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
  const voice = s.audioUrl ? new URL(s.audioUrl, location.href).searchParams.get("v") : null;
  const key = voice && s.text ? cacheKey(voice, s.lang, s.text) : null;
  let blob = key ? await fromCache(key) : undefined;
  if (!blob && s.audioUrl && waitMs > 0) {
    try {
      const res = await fetch(s.audioUrl, { signal: AbortSignal.timeout(waitMs) });
      if (res.ok) blob = await res.blob();
    } catch {}
    if (blob && key) void save(key, blob);
  }
  if (blob && (await play(blob))) return;
  await builtIn(s.text);
}

let unlocked = false;
/** Call from user taps until it works, so later sentences can play without one (Safari). */
export function unlockAudio() {
  const a = el();
  if (unlocked || !a.paused) return; // never cut off a sentence that is already playing
  a.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
  a.play().then(() => (unlocked = true), () => {});
  // iOS also needs one utterance from a tap before the built-in voice can speak on its own.
  if ("speechSynthesis" in window) speechSynthesis.speak(new SpeechSynthesisUtterance(""));
}

export function stopSpeaking() {
  audioEl?.pause();
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}
