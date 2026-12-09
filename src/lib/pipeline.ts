import type { GlassesInfo, InterpretResult, Lang, SessionState, TtsStatus } from "./types";

// Pipeline (SPEC §7): idle → capturing → analysing → confirming → speaking → idle, plus error.
// Pure reducer over SessionState; the server hub (src/lib/server/hub.ts) owns the one live copy.

export type Action =
  | { type: "capture-start" }
  | { type: "captured" }
  | { type: "partial"; run: number; result: Partial<InterpretResult> }
  | { type: "result"; run: number; result: InterpretResult; tts: TtsStatus[] }
  | { type: "fail"; run?: number; error: string }
  /** Re-send the last capture. The hub only sends this when it still has one. */
  | { type: "retry" }
  | { type: "yes"; audioUrl?: string }
  | { type: "no" }
  | { type: "advance" }
  | { type: "browse"; delta: 1 | -1 }
  | { type: "spoken" }
  | { type: "reset" }
  | { type: "tts"; run: number; tts: TtsStatus[] }
  | { type: "glasses"; connected: boolean; device?: GlassesInfo }
  | { type: "camera"; on: boolean }
  | { type: "companion"; on: boolean };

export function initialState(language: Lang = "en"): SessionState {
  return {
    phase: "idle",
    run: 0,
    language,
    glasses: { connected: false },
    result: null,
    index: 0,
    attempts: 0,
    verdict: null,
    exhausted: false,
    tts: [],
    spoken: null,
    error: null,
  };
}

/** Candidates the wearer can step through (up to 3). While streaming, the last one may still be half-written. */
export const shown = (s: Pick<SessionState, "result" | "streaming">) => Math.min(3, Math.max(0, (s.result?.candidates?.length ?? 0) - (s.streaming ? 1 : 0)));

export function reducer(s: SessionState, a: Action): SessionState {
  switch (a.type) {
    case "capture-start":
      if (s.phase === "analysing" || s.phase === "speaking") return s;
      return { ...s, phase: "capturing", error: null, exhausted: false, verdict: null };
    case "captured":
      if (s.phase === "analysing" || s.phase === "speaking") return s;
      return { ...initialState(s.language), glasses: s.glasses, companion: s.companion, phase: "analysing", run: s.run + 1, spoken: s.spoken };
    case "partial":
      if (a.run !== s.run || !(s.phase === "analysing" || (s.phase === "confirming" && s.streaming))) return s;
      // The first card is finished once the second one has started: show it now, don't wait for all three.
      if (s.phase === "analysing" && (a.result.candidates?.length ?? 0) >= 2)
        return { ...s, phase: "confirming", streaming: true, result: a.result, index: 0, attempts: 1 };
      return { ...s, result: a.result };
    case "result":
      if (a.run === s.run && s.phase === "confirming" && s.streaming) {
        // Keep the wearer's place; a No on the last card while it streamed may have run past the end.
        const done = { ...s, streaming: false, result: a.result, tts: a.tts };
        return s.index >= shown(done) ? { ...done, phase: "idle", verdict: null, exhausted: true } : done;
      }
      if (a.run !== s.run || s.phase !== "analysing") return s;
      if (!a.result.candidates.length) return { ...s, phase: "error", result: a.result, error: a.result.reasoning_short || "No sentence found. Try again." };
      return { ...s, phase: "confirming", result: a.result, index: 0, attempts: 1, tts: a.tts };
    case "fail":
      if (a.run !== undefined && a.run !== s.run) return s;
      return { ...s, phase: "error", error: a.error };
    case "retry":
      return { ...initialState(s.language), glasses: s.glasses, companion: s.companion, phase: "analysing", run: s.run + 1, spoken: s.spoken };
    case "yes": {
      const c = s.phase === "confirming" && !s.verdict && s.index < shown(s) ? s.result?.candidates?.[s.index] : undefined;
      if (!c) return s;
      return { ...s, phase: "speaking", verdict: "yes", spoken: { text: c.text, lang: s.language, audioUrl: a.audioUrl } };
    }
    case "no":
      if (s.phase !== "confirming" || s.verdict) return s;
      return { ...s, verdict: "no" };
    case "advance":
      if (s.verdict !== "no" || !s.result) return s;
      // 3× No (or fewer candidates) → back to idle with "Try again".
      if (s.index + 1 >= (s.streaming ? 3 : shown(s))) return { ...s, phase: "idle", verdict: null, exhausted: true };
      return { ...s, verdict: null, index: s.index + 1, attempts: s.attempts + 1 };
    case "browse": {
      if (s.phase !== "confirming" || s.verdict || !shown(s)) return s;
      const index = (s.index + a.delta + shown(s)) % shown(s);
      return { ...s, index, attempts: Math.max(s.attempts, index + 1) };
    }
    case "spoken":
      if (s.phase !== "speaking") return s;
      return { ...s, phase: "idle", verdict: null };
    case "reset":
      // Bump run so answers still in flight for the old capture are dropped.
      return { ...initialState(s.language), glasses: s.glasses, companion: s.companion, run: s.run + 1 };
    case "tts":
      if (a.run !== s.run) return s;
      return { ...s, tts: a.tts };
    case "glasses":
      return { ...s, glasses: { ...s.glasses, connected: a.connected, device: a.device ?? s.glasses.device } };
    case "camera":
      return { ...s, glasses: { ...s.glasses, cameraOff: !a.on } };
    case "companion":
      return { ...s, companion: a.on };
  }
}
