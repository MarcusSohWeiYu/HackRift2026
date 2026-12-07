import type { Lang } from "@/lib/types";

// The one place that speaks (D-019). Callers don't know which voice is used:
// pre-generated cloud audio when the server made some, else the best installed browser voice.

const PREFERRED: Record<Lang, string[]> = { en: ["en-SG", "en-GB", "en-US", "en"] };
/** Give up on cloud audio that hasn't started by then (slow or 404) and use the browser voice. */
const START_MS = 3000;

let audioEl: HTMLAudioElement | null = null;
const el = () => (audioEl ??= new Audio());

function voices(): Promise<SpeechSynthesisVoice[]> {
  const now = speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  // Chrome loads voices async; don't wait more than 1 s.
  return new Promise((resolve) => {
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1000);
  });
}

/** Best voice for the language: macOS "Premium", then "Enhanced", then any, in region order. */
export function pickVoice(all: Pick<SpeechSynthesisVoice, "lang" | "name">[], lang: Lang) {
  const quality = (v: { name: string }) => (/premium/i.test(v.name) ? 2 : /enhanced/i.test(v.name) ? 1 : 0);
  for (const tag of PREFERRED[lang]) {
    const matches = all.filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith(tag.toLowerCase()));
    if (matches.length) return matches.reduce((best, v) => (quality(v) > quality(best) ? v : best));
  }
  return undefined;
}

function notAllowed(message: string) {
  const err = new Error(message);
  err.name = "NotAllowedError";
  return err;
}

async function browserVoice(text: string, lang: Lang): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return;
  const voice = pickVoice(await voices(), lang) as SpeechSynthesisVoice | undefined;
  speechSynthesis.cancel();
  return new Promise((resolve, reject) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice?.lang ?? PREFERRED[lang][0];
    if (voice) u.voice = voice;
    u.rate = 0.95;
    // Chrome sometimes never fires "end"; don't hang the pipeline.
    const guard = setTimeout(resolve, 3000 + text.length * 150);
    u.onend = () => (clearTimeout(guard), resolve());
    u.onerror = (e) => {
      clearTimeout(guard);
      if (e.error === "interrupted" || e.error === "canceled") resolve();
      // Autoplay policy: speech needs a user gesture first, same as audio.
      else reject(e.error === "not-allowed" ? notAllowed("Speech blocked") : new Error(`Speech failed: ${e.error}`));
    };
    speechSynthesis.speak(u);
  });
}

/** Plays cloud audio; resolves true when it played to the end, false when it failed (caller falls back). */
function cloudVoice(url: string): Promise<boolean> {
  const a = el();
  return new Promise((resolve, reject) => {
    const finish = (ok: boolean) => {
      clearTimeout(guard);
      a.onplaying = a.onended = a.onerror = null;
      resolve(ok);
    };
    const guard = setTimeout(() => (a.pause(), finish(false)), START_MS);
    a.onplaying = () => clearTimeout(guard);
    a.onended = () => finish(true);
    a.onerror = () => finish(false);
    a.src = url;
    a.play().catch((e: DOMException) => {
      clearTimeout(guard);
      if (e.name === "NotAllowedError") reject(notAllowed("Audio blocked"));
      else finish(false);
    });
  });
}

/**
 * Speak the confirmed sentence; resolves when it ends. Throws NotAllowedError when the
 * browser blocks sound until a click (show an "Enable sound" button and call again from it).
 */
export async function speak(s: { text: string; lang: Lang; audioUrl?: string }): Promise<void> {
  if (s.audioUrl && (await cloudVoice(s.audioUrl))) return;
  await browserVoice(s.text, s.lang);
}

/** Call from the first user gesture so later sentences can play without one (Safari). */
export function unlockAudio() {
  const a = el();
  if (a.src) return;
  a.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
  a.play().catch(() => {});
}

export function stopSpeaking() {
  audioEl?.pause();
  if (typeof window !== "undefined" && "speechSynthesis" in window) speechSynthesis.cancel();
}
