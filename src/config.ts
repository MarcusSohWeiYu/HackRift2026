// Thresholds and tunables. Calibrate with the real glasses (F10).

export const config = {
  /** Max recording length (SPEC §5). */
  maxRecordMs: 6000,
  /** Capture frame long edge and JPEG quality (SPEC §9.7; ~768px for speed, D-015). */
  frameMaxPx: 768,
  frameQuality: 0.7,
  previewMaxPx: 640,
  previewFps: 4,

  imu: {
    sampleHz: 50,
    batchMs: 100,
    /** Peak angular velocity (deg/s) a nod or shake swing must pass. */
    nodPeakDps: 60,
    shakePeakDps: 60,
    /** The other axis must stay below this fraction of the main axis peak. */
    crossAxisRatio: 0.5,
    /** Rolling window for classification. */
    windowMs: 1500,
    /** Ignore motion this long after a new candidate appears (SPEC §6.3). */
    candidateDebounceMs: 600,
    /** Lock after a detected gesture. */
    gestureLockMs: 1000,
    /** Below this (deg/s), the head counts as still for the motion arrow. */
    stillDps: 15,
    /** Flip if the real glasses report pitch with the opposite sign. */
    pitchSign: 1,
  },

  interpret: {
    /** Per Gemini call (hearing and sentences). 10 s timed out on Render (2026-12-10). */
    timeoutMs: 20000,
    historyLimit: 20,
  },

  /** Voca's own speech model on Colab (VOCA_ASR_URL). Slower than this: Gemini hears instead. */
  voca: {
    timeoutMs: 40000,
  },

  /** Most Gemini calls per day (a turn = 2, a voice = 1; D-043). GEMINI_DAILY_CALLS overrides. */
  geminiDailyCalls: 3000,

  /** Glasses count as connected if they posted a frame this recently. */
  glassesTimeoutMs: 3000,
} as const;

/** false: the phone's built-in voice speaks at once after Yes (no 3–4 s Gemini TTS wait, no TTS calls). true: Gemini voice. */
export const CLOUD_VOICE = true;

/**
 * Voices the wearer can pick on the companion (D-058). Each works on both voice services: `eleven` is the
 * ElevenLabs premade voice (TTS_PROVIDER=elevenlabs), `gemini` the Gemini voice. All 4 tested 2026-12-09.
 */
export const VOICES = [
  { name: "George", label: "George · male, warm", eleven: "JBFqnCBsd6RMkjVDRZzb", gemini: "Charon" },
  { name: "Brian", label: "Brian · male, deep", eleven: "nPczCjzI2devNBz1zQrb", gemini: "Orus" },
  { name: "Sarah", label: "Sarah · female, confident", eleven: "EXAVITQu4vr4xnSDxMaL", gemini: "Aoede" },
  { name: "Alice", label: "Alice · female, clear", eleven: "Xb7hH8MSUJpSbSDYk0k2", gemini: "Sulafat" },
] as const;
export const VOICE_SAMPLE = "Hi, this is my voice.";
/** "Say this?" goes away after this long with no touch: the wearer has moved on. */
export const CONFIRM_IDLE_MS = 10_000;
/** Judge account shown on /login when the site is password-protected (Render, D-065). Public on purpose. */
export const JUDGE_ACCOUNT = { username: "judge", password: "12345678" } as const;
