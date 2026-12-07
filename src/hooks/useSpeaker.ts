"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { control } from "@/lib/api";
import { speak } from "@/lib/tts/speak";
import type { SessionState } from "@/lib/types";

export type Voice = "patient" | "browser";
type Spoken = NonNullable<SessionState["spoken"]>;
type Outcome = "ended" | "blocked" | "failed";

/** 44-byte silent WAV, played on the first user gesture to unlock the audio element (Safari). */
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
/** Give up on the mp3 if it hasn't started by then (slow/404) and use the browser voice. */
const START_MS = 3000;

function playUrl(el: HTMLAudioElement, url: string, onStart: () => void): Promise<Outcome> {
  return new Promise((resolve) => {
    const finish = (o: Outcome) => {
      clearTimeout(guard);
      el.onplaying = el.onended = el.onerror = null;
      resolve(o);
    };
    const guard = setTimeout(() => {
      el.pause();
      finish("failed");
    }, START_MS);
    el.onplaying = () => {
      clearTimeout(guard);
      onStart();
    };
    el.onended = () => finish("ended");
    el.onerror = () => finish("failed");
    el.src = url;
    el.play().catch((e: DOMException) => finish(e.name === "NotAllowedError" ? "blocked" : "failed"));
  });
}

/**
 * Speaks the confirmed sentence once per (run, text) while the server is in "speaking":
 * patient's-voice mp3 first, browser speechSynthesis as fallback, then reports `spoken`.
 */
export function useSpeaker(state: SessionState) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const played = useRef<string | null>(null);
  const [voice, setVoice] = useState<Voice | null>(null);
  const [blocked, setBlocked] = useState<{ key: string; spoken: Spoken } | null>(null);

  const sp = state.phase === "speaking" ? state.spoken : null;
  const key = sp ? `${state.run}:${sp.lang}:${sp.text}` : null;

  const el = () => (audio.current ??= new Audio());

  async function say(k: string, s: Spoken) {
    setBlocked(null);
    setVoice(null);
    if (s.audioUrl) {
      const o = await playUrl(el(), s.audioUrl, () => setVoice("patient"));
      if (o === "ended") return control({ action: "spoken" });
      if (o === "blocked") return setBlocked({ key: k, spoken: s });
    }
    setVoice("browser");
    try {
      await speak(s.text, s.lang);
    } catch (e) {
      if ((e as Error).name === "NotAllowedError") return setBlocked({ key: k, spoken: s });
      toast.error((e as Error).message);
    }
    control({ action: "spoken" });
  }

  const start = useEffectEvent((k: string) => state.spoken && say(k, state.spoken));
  useEffect(() => {
    // The ref survives StrictMode's effect re-run, so each sentence plays once.
    if (!key || played.current === key) return;
    played.current = key;
    start(key);
  }, [key]);

  // Autoplay policy: the first click or key press unlocks audio for later automatic playback.
  useEffect(() => {
    const unlock = () => {
      const a = el();
      if (a.src) return;
      a.src = SILENT;
      a.play().catch(() => {});
    };
    window.addEventListener("pointerdown", unlock, { once: true, capture: true });
    window.addEventListener("keydown", unlock, { once: true, capture: true });
    return () => {
      window.removeEventListener("pointerdown", unlock, { capture: true });
      window.removeEventListener("keydown", unlock, { capture: true });
    };
  }, []);

  useEffect(() => () => audio.current?.pause(), []);

  const needsSound = !!blocked && blocked.key === key;
  return {
    /** Which voice spoke (or is speaking) the last sentence. */
    voice,
    /** Playback was blocked by the browser; show an "Enable sound" button. */
    needsSound,
    /** Call from a click handler: plays the blocked sentence, then reports `spoken`. */
    enableSound: () => blocked && needsSound && say(blocked.key, blocked.spoken),
  };
}
