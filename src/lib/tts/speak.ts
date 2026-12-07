import type { Lang } from "@/lib/types";

// The one place that speaks. Only the server's Gemini (or ElevenLabs) voice; never the browser's
// built-in voice (Jeff, 2026-12-08). No audio means an error the caller shows, not a robot voice.

/** Gemini audio can take a few seconds when it wasn't ready yet; don't cut it off early. */
const START_MS = 14_000;

let audioEl: HTMLAudioElement | null = null;
const el = () => (audioEl ??= new Audio());

function notAllowed(message: string) {
  const err = new Error(message);
  err.name = "NotAllowedError";
  return err;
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
  if (!s.audioUrl) throw new Error("No voice: set GEMINI_API_KEY in .env.local");
  if (!(await cloudVoice(s.audioUrl))) throw new Error("The Gemini voice didn't load. Try again.");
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
}
