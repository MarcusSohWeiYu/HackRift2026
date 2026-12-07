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
    timeoutMs: 10000,
    historyLimit: 20,
  },

  /** Glasses count as connected if they posted a frame this recently. */
  glassesTimeoutMs: 3000,
} as const;
