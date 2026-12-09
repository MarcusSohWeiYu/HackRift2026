"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { control } from "@/lib/api";
import { speak, stopSpeaking, unlockAudio } from "@/lib/tts/speak";
import type { SessionState } from "@/lib/types";

type Spoken = NonNullable<SessionState["spoken"]>;

/** Speaks the confirmed sentence once per (run, text) while the server is in "speaking", then reports `spoken`. */
export function useSpeaker(state: SessionState, enabled = true) {
  const played = useRef<string | null>(null);
  const [blocked, setBlocked] = useState<{ key: string; spoken: Spoken } | null>(null);

  const sp = enabled && state.phase === "speaking" ? state.spoken : null;
  const key = sp ? `${state.run}:${sp.text}` : null;

  async function say(k: string, s: Spoken) {
    setBlocked(null);
    // Natural Gemini voice over the robotic built-in one: wait for it while it's still being made
    // (~6 s per sentence, started when the card shows); only a failed one falls back at once.
    const tts = state.tts[Number(new URL(s.audioUrl ?? "/", location.href).searchParams.get("i"))];
    // iPhone plays at call volume while the page has used the mic; "playback" = media volume (louder).
    // Only while speaking (the mic is closed then): "playback" blocks the mic, so back to "auto" after.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "playback";
    try {
      await speak(s, tts === "ready" ? 3000 : tts === "pending" ? 8000 : 0);
    } catch (e) {
      if ((e as Error).name === "NotAllowedError") return setBlocked({ key: k, spoken: s });
      toast.error((e as Error).message);
    } finally {
      if (session) session.type = "auto";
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

  // Autoplay policy: a tap or key press unlocks audio for later automatic playback (tried until it works).
  // click, not pointerdown: iPhone Safari doesn't count a touch pointerdown as a user gesture.
  useEffect(() => {
    window.addEventListener("click", unlockAudio, { capture: true });
    window.addEventListener("keydown", unlockAudio, { capture: true });
    return () => {
      window.removeEventListener("click", unlockAudio, { capture: true });
      window.removeEventListener("keydown", unlockAudio, { capture: true });
      stopSpeaking();
    };
  }, []);

  const needsSound = !!blocked && blocked.key === key;
  return {
    /** Playback was blocked by the browser; show an "Enable sound" button. */
    needsSound,
    /** Call from a click handler: plays the blocked sentence, then reports `spoken`. */
    enableSound: () => blocked && needsSound && say(blocked.key, blocked.spoken),
  };
}
