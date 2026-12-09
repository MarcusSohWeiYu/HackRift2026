// Shared contract. Single source of truth for data shapes (CLAUDE.md).
// Any change here gets a ⚠ BREAKING note in docs/WORKLOG.md.

/** English only for now (D-020). Add languages here when the product needs them. */
export type Lang = "en";

export type Candidate = { text: string; icon: string; confidence: number };
export type Urgency = "none" | "discomfort" | "help";

export type InterpretResult = {
  transcript_guess: string;
  detected_object: string;
  profile_hint: string;
  candidates: Candidate[];
  urgency: Urgency;
  reasoning_short: string;
  /** Gemini saw the finger/marker on one item. false: "this" can't be named from the picture. */
  finger_seen?: boolean;
  /** "reply": answering what the partner said. "request": asking for something (often pointed at). */
  mode?: "reply" | "request";
  /** Split of the clip: the partner's words and the wearer's own sounds (either may be empty). */
  partner_said?: string;
  wearer_said?: string;
  /** The wearer's words were clear and complete: said as heard, no confirmation (D-034). */
  clear?: boolean;
  /** Item names read off the menu/scene in the image, exactly as written. */
  visible_items?: string[];
  /** "gemini" when a real model answered, "mock" when GEMINI_API_KEY is unset. */
  source?: "gemini" | "mock";
  /** Who made the literal transcript: Voca's own speech model, or Gemini (fallback / no VOCA_ASR_URL). */
  heardBy?: "voca" | "gemini";
  latencyMs?: number;
};

/** One line of the ongoing conversation: what the partner said, or a sentence the wearer confirmed. */
export type ConversationTurn = { who: "partner" | "wearer"; text: string };

export type InterpretRequest = {
  /** Recent turns of this conversation (oldest first), so a reply can follow on from them. */
  conversation?: ConversationTurn[];
  /** base64 JPEG (no data: prefix), annotated with the pointing marker. Absent for a dashboard-mic capture. */
  image?: string;
  /** true with `point`: a red marker is drawn. true without `point`: look for the wearer's finger in the image. */
  pointing: boolean;
  point?: { x: number; y: number };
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
  /** What Voca literally heard before interpreting: pairs of heard -> meant teach it this person's speech. */
  heard?: string;
  /** Whose sentence this was (Patient.id). Missing on old entries: the first patient's. */
  patientId?: string;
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

/** One person a helper looks after. knownSubstitutions holds the helper's fixes: how they sounded -> what they meant. */
export type Patient = Profile & { id: string };

/** data/patients.json: everyone a helper looks after, and who is using Voca right now. */
export type PatientsFile = { active: string; patients: Patient[] };

/** A finished turn, for the helper page: what Voca heard and what was said (null = none of the guesses fitted). */
export type HelperTurn = { patientId: string; heard: string; said: string | null; at: string };

/** POST /api/patients — the helper page. */
export type PatientsBody = { action: "save"; patient: Patient } | { action: "use"; id: string };

export type PipelineState = "idle" | "capturing" | "analysing" | "confirming" | "speaking" | "error";
export type Motion = { dx: number; dy: number; direction: "up" | "down" | "left" | "right" | "still" };
export type Gesture = "nod" | "shake";

// ─── Glasses protocol ────────────────────────────────────────────────────────
// Real glasses (or Marcus's adapters) must speak the HTTP + SSE API below,
// as the simulator at /glasses does today.

/**
 * One gyroscope reading. Angular velocity in degrees per second.
 * pitch > 0: head tilting down (nose down). yaw > 0: head turning right.
 * roll > 0: right ear towards right shoulder.
 */
export type ImuSample = { t: number; pitch: number; yaw: number; roll: number };

export type GlassesInfo = { id: string; name: string; simulated: boolean };

// ─── HTTP + SSE API (DECISIONS D-012..D-018) ──────────────────────────────────
// One Node process owns the pipeline state. Glasses POST, everyone listens on
// GET /api/stream (Server-Sent Events).

/**
 * POST /api/frame — glasses → server. `preview` ~4 fps, `capture` once per tap.
 * A capture without `device` comes from the dashboard mic (no glasses) and may have no image.
 */
export type FrameUpload = {
  kind: "preview" | "capture";
  /** base64 JPEG (no data: prefix), long edge ≤ config.frameMaxPx, marker drawn at `point`. Required for previews. */
  image?: string;
  /** true + `point`: tapped/clicked marker. true without `point`: pointing with a finger seen in the image (camera). */
  pointing: boolean;
  point?: { x: number; y: number };
  /** Head motion at the time of the frame, for the dashboard arrow. */
  motion?: Motion;
  /** capture only */
  audio?: string;
  audioMime?: string;
  speechText?: string;
  device?: GlassesInfo;
};

/** POST /api/confirm — glasses gesture or dashboard Yes/No button. */
export type ConfirmBody = { gesture: Gesture; source: "glasses" | "dashboard" };

/** POST /api/control — dashboard actions. */
export type ControlBody =
  // Spacebar / Speak: server tells the glasses to capture. Optional dashboard-mic audio is used
  // when the glasses' capture has no speech of its own (phone as the glasses).
  | { action: "capture-request"; audio?: string; audioMime?: string }
  | { action: "retry" } // re-run the last capture
  | { action: "reset" }
  | { action: "spoken" } // dashboard finished playing the sentence
  | { action: "browse"; delta: 1 | -1 }
  | { action: "dismiss" } // "Say this?" ignored for a while: drop it, keep the conversation
  | { action: "voice"; voice: string } // the wearer's voice (one of config VOICES)
  | { action: "auto-speak"; on: boolean } // "Auto-speak clear speech": skip "Say this?" for clear speech (off by default)
  | { action: "camera"; on: boolean } // the glasses camera, switched on/off from the companion
  | { action: "context"; audio: string; audioMime: string }; // always-listening clip heard while Voca was busy: kept as conversation context only

export type TtsStatus = "none" | "pending" | "ready" | "failed";

/** Small, sent whole on every change. Heavy payloads go in their own events. */
export type SessionState = {
  phase: PipelineState;
  /** Bumped per capture; stale async results for older runs are dropped. */
  run: number;
  language: Lang;
  /** cameraOff: switched off on the companion; the glasses page stops its camera and sends no frames. */
  glasses: { connected: boolean; device?: GlassesInfo; cameraOff?: boolean };
  /** Filled in live while Gemini streams; complete once phase is "confirming" and streaming is off. */
  result: Partial<InterpretResult> | null;
  /** The first card is up while later ones still stream in (only finished ones can be answered). */
  streaming?: boolean;
  /** A companion phone is connected: it plays the voice, so the laptop dashboard stays quiet. */
  companion?: boolean;
  index: number;
  attempts: number;
  verdict: "yes" | "no" | null;
  exhausted: boolean;
  /** Cloud-voice audio per candidate index, pre-generated (D-019). "none" = no voice configured. */
  tts: TtsStatus[];
  spoken: { text: string; lang: Lang; audioUrl?: string } | null;
  error: string | null;
};

/** The capture as the dashboard shows it (panel ① frame, panel ② waveform). */
export type CaptureView = Pick<FrameUpload, "image" | "pointing" | "point" | "audio" | "audioMime" | "speechText"> & {
  run: number;
};

/** SSE events on GET /api/stream. `event:` name → `data:` JSON. */
export type StreamEvents = {
  state: SessionState;
  preview: { image: string; pointing: boolean; point?: { x: number; y: number }; motion?: Motion; t: number };
  capture: CaptureView;
  /** For the glasses: do something now. */
  command: { type: "capture-request"; t: number };
};

/** One confirmed sentence saved for nightly training (opt-in). `keep: false` = reworded, not used to train. */
export type LearnClip = { id: string; said: string; heard: string; wer: number; keep: boolean; mime: string; at: string };
/** A trained model version. WERs are simulated for the demo (D-061). `owner` is set for a personal model. */
export type LearnModel = { id: string; label: string; kind: "base" | "community" | "personal"; owner?: string; night: number; date: string; accepted: boolean;
  /** Word error % on each user's held-back clips (personal models: the owner only). */
  wer: Record<string, number> };
/** "personal" / "community": always the newest of that kind (updates every night). Any other value: a pinned model id. */
export type LearnChoice = "personal" | "community" | string;
/** One person sending clips. "you" is the real wearer; the others are simulated. */
export type LearnUser = { id: string; name: string; share: boolean; choice: LearnChoice; baseWer: number; simulated: boolean };
/** One user's part of a night: clips sent, and the model + word errors they use after it. */
export type LearnUserNight = { user: string; real: number; sim: number; kept: number; personal?: { model: string; oldWer: number; newWer: number; accepted: boolean }; inUse: { model: string; wer: number; pinned: boolean } };
export type LearnNight = {
  night: number;
  date: string;
  community: { model: string; oldWer: number; newWer: number; accepted: boolean };
  users: LearnUserNight[];
  simulated: true;
};
export type LearnStep = "collect" | "filter" | "upload" | "community" | "personal" | "test" | "distribute";
/** GET /api/learn: the queue, the people, the models, the nightly history and the run in progress. */
export type LearnStatus = {
  nextRunAt: string;
  queue: LearnClip[];
  users: LearnUser[];
  models: LearnModel[];
  nights: LearnNight[];
  run: { step: LearnStep; progress: number; night: Partial<LearnNight> } | null;
};
