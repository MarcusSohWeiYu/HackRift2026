import type { GlassesSignal, InterpretResult, Lang, PipelineState } from "@/lib/types";

// Dashboard pipeline (SPEC §7): idle → capturing → analysing → confirming → speaking → idle, plus error.

export type Capture = Extract<GlassesSignal, { type: "capture" }>;

export type DashState = {
  phase: PipelineState;
  /** Bumped on every new capture so late API answers for an old one are dropped. */
  run: number;
  capture: Capture | null;
  result: InterpretResult | null;
  /** Candidate on screen during confirming. */
  index: number;
  /** Candidates shown so far, including the confirmed one. */
  attempts: number;
  /** Brief verdict shown in panel ④ before moving on. */
  verdict: "yes" | "no" | null;
  /** All candidates rejected: show "Try again". */
  exhausted: boolean;
  spoken: { text: string; lang: Lang } | null;
  error: string | null;
};

export type DashAction =
  | { type: "capture-start" }
  | { type: "captured"; capture: Capture }
  | { type: "result"; run: number; result: InterpretResult }
  | { type: "fail"; run?: number; error: string }
  | { type: "retry" }
  | { type: "yes"; lang: Lang }
  | { type: "no" }
  | { type: "advance" }
  | { type: "browse"; delta: 1 | -1 }
  | { type: "spoken" };

export const initialState: DashState = {
  phase: "idle",
  run: 0,
  capture: null,
  result: null,
  index: 0,
  attempts: 0,
  verdict: null,
  exhausted: false,
  spoken: null,
  error: null,
};

export function reducer(s: DashState, a: DashAction): DashState {
  switch (a.type) {
    case "capture-start":
      if (s.phase === "analysing" || s.phase === "speaking") return s;
      return { ...s, phase: "capturing", error: null, exhausted: false, verdict: null };
    case "captured":
      if (s.phase === "analysing" || s.phase === "speaking") return s;
      return { ...initialState, phase: "analysing", run: s.run + 1, capture: a.capture, spoken: s.spoken };
    case "result":
      if (a.run !== s.run || s.phase !== "analysing") return s;
      if (!a.result.candidates.length) return { ...s, phase: "error", result: a.result, error: "No sentence found. Try again." };
      return { ...s, phase: "confirming", result: a.result, index: 0, attempts: 1 };
    case "fail":
      if (a.run !== undefined && a.run !== s.run) return s;
      return { ...s, phase: "error", error: a.error };
    case "retry":
      // Re-send the same capture.
      if (!s.capture) return { ...s, phase: "idle", error: null };
      return { ...s, phase: "analysing", run: s.run + 1, error: null, result: null };
    case "yes": {
      const c = s.phase === "confirming" && !s.verdict ? s.result?.candidates[s.index] : undefined;
      if (!c) return s;
      return { ...s, phase: "speaking", verdict: "yes", spoken: { text: a.lang === "zh" ? c.text_zh : c.text, lang: a.lang } };
    }
    case "no":
      if (s.phase !== "confirming" || s.verdict) return s;
      return { ...s, verdict: "no" };
    case "advance": {
      if (s.verdict !== "no" || !s.result) return s;
      // 3× No (or fewer candidates) → back to idle with "Try again".
      if (s.index + 1 >= Math.min(3, s.result.candidates.length)) return { ...s, phase: "idle", verdict: null, exhausted: true };
      return { ...s, verdict: null, index: s.index + 1, attempts: s.attempts + 1 };
    }
    case "browse": {
      if (s.phase !== "confirming" || s.verdict || !s.result) return s;
      const n = Math.min(3, s.result.candidates.length);
      const index = (s.index + a.delta + n) % n;
      return { ...s, index, attempts: Math.max(s.attempts, index + 1) };
    }
    case "spoken":
      if (s.phase !== "speaking") return s;
      return { ...s, phase: "idle", verdict: null };
  }
}
