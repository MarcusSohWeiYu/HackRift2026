// Makes the Gemini voice as loud as a phone speaker allows. Gemini's PCM comes out quiet, and a phone
// already at max volume can't go higher, so the sound itself is raised: speech brought up to a loud
// average level, with peaks rounded off just under full scale instead of clipping harshly.

/** Average (RMS) level to aim for, as a share of full scale (about -12 dBFS: loud, like a podcast at max). */
const TARGET_RMS = 0.25;
/** Never boost more than this (a near-silent clip stays near silent). */
const MAX_GAIN = 12;
/** Above this, peaks are squeezed smoothly so they never pass 1. */
const KNEE = 0.6;

/** Gemini's speech needs about this gain (measured 2026-12-09); used for streamed chunks, which can't be measured whole. */
export const STREAM_GAIN = 2.3;

/** 16-bit little-endian mono PCM → a louder copy. `fixedGain` skips measuring the clip. */
export function louder(pcm: Uint8Array, fixedGain?: number): Uint8Array {
  const n = pcm.length >> 1;
  const view = new DataView(pcm.buffer, pcm.byteOffset, n * 2);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += (view.getInt16(i * 2, true) / 32768) ** 2;
  const rms = Math.sqrt(sum / Math.max(1, n));
  if (!fixedGain && rms === 0) return pcm;
  const gain = fixedGain ?? Math.min(MAX_GAIN, TARGET_RMS / rms);
  const out = new Uint8Array(n * 2);
  const w = new DataView(out.buffer);
  for (let i = 0; i < n; i++) {
    const x = (view.getInt16(i * 2, true) / 32768) * gain;
    const a = Math.abs(x);
    // Soft limiter: unchanged below the knee, then eased towards (but never past) full scale.
    const y = a <= KNEE ? a : KNEE + (1 - KNEE) * Math.tanh((a - KNEE) / (1 - KNEE));
    w.setInt16(i * 2, Math.round(Math.sign(x) * y * 32767), true);
  }
  return out;
}
