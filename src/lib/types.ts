// Shared contract. Single source of truth for data shapes (CLAUDE.md).
// Any change here gets a ⚠ BREAKING note in docs/WORKLOG.md.

export type Lang = "en" | "zh";

export type Candidate = { text: string; text_zh: string; icon: string; confidence: number };
export type Urgency = "none" | "discomfort" | "help";

export type InterpretResult = {
  transcript_guess: string;
  detected_object: string;
  profile_hint: string;
  candidates: Candidate[];
  urgency: Urgency;
  reasoning_short: string;
  /** "gemini" when a real model answered, "mock" when GEMINI_API_KEY is unset. */
  source?: "gemini" | "mock";
  latencyMs?: number;
};

export type InterpretRequest = {
  /** base64 JPEG (no data: prefix), annotated with the pointing marker. */
  image: string;
  pointing: boolean;
  /** base64 audio (no data: prefix). Empty string when there is no recording. */
  audio: string;
  audioMime: string;
  /** Simulator only: what the wearer said, as text, when no audio was recorded. */
  speechText?: string;
  outputLanguage: Lang;
  localTime: string;
};

export type HistoryEntry = {
  text: string;
  language: Lang;
  urgency: Urgency;
  candidateRank: number;
  attempts: number;
  createdAt: string;
};

export type Profile = {
  name: string;
  outputLanguage: Lang;
  inputLanguages: string[];
  usualOrders: string[];
  commonNeeds: string[];
  knownSubstitutions: Record<string, string>;
  notes: string;
};

export type PipelineState = "idle" | "capturing" | "analysing" | "confirming" | "speaking" | "error";
export type Motion = { dx: number; dy: number; direction: "up" | "down" | "left" | "right" | "still" };
export type Gesture = "nod" | "shake";

// ─── Glasses protocol ────────────────────────────────────────────────────────
// What a pair of smart glasses sends to the Voca app. The simulator at /glasses
// speaks this protocol today; real glasses (or Marcus's webcam/IMU adapters)
// must emit the same messages. Transport: src/lib/glasses/link.ts.

/**
 * One gyroscope reading. Angular velocity in degrees per second.
 * pitch > 0: head tilting down (nose down). yaw > 0: head turning right.
 * roll > 0: right ear towards right shoulder.
 */
export type ImuSample = { t: number; pitch: number; yaw: number; roll: number };

export type GlassesInfo = { id: string; name: string; simulated: boolean };

/** Glasses → app */
export type GlassesSignal =
  /** Sent on connect and in reply to "ping". */
  | { type: "hello"; device: GlassesInfo; t: number }
  /** Low-rate live view (~4 fps), base64 JPEG ≤ 640px, no marker drawn. */
  | { type: "preview"; frame: string; t: number }
  /** Gyroscope batch, ~50 Hz sampled, sent every ~100 ms. */
  | { type: "imu"; samples: ImuSample[] }
  /** Wearer tapped the temple (or pressed the capture button). */
  | { type: "tap"; t: number }
  /** One capture: frame + what was said. Sent after "tap" or a "capture-request". */
  | {
      type: "capture";
      t: number;
      /** base64 JPEG ≤ 1024px, pointing marker already drawn when pointing. */
      frame: string;
      pointing: boolean;
      /** Normalised 0..1 target point, when pointing. */
      point?: { x: number; y: number };
      audio?: string;
      audioMime?: string;
      speechText?: string;
    }
  | { type: "bye"; t: number };

/** App → glasses */
export type AppCommand =
  | { type: "ping"; t: number }
  /** Ask the glasses for a capture now (Spacebar / Speak button on the dashboard). */
  | { type: "capture-request"; t: number }
  /** Pipeline state, so the glasses can give feedback (LED, haptics, earpiece). */
  | { type: "status"; state: PipelineState; text?: string; t: number };
