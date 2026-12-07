"use client";

// Gemini accepts wav, mp3, aiff, aac, ogg and flac, but Chrome's MediaRecorder gives webm/opus.
const GEMINI_AUDIO = /^audio\/(wav|x-wav|mp3|mpeg|aiff|aac|ogg|flac)$/;

/** Returns audio Gemini can read: unchanged if already supported, else 16 kHz mono WAV. */
export async function toGeminiAudio(b64: string, mime: string): Promise<{ audio: string; audioMime: string }> {
  if (!b64 || GEMINI_AUDIO.test(mime)) return { audio: b64, audioMime: mime };
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  // decodeAudioData resamples to the context's rate.
  const buf = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(bytes.buffer);
  return { audio: bytesToB64(encodeWav(buf.getChannelData(0), buf.sampleRate)), audioMime: "audio/wav" };
}

function encodeWav(samples: Float32Array, rate: number): Uint8Array {
  const out = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const str = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  out.setUint32(4, 36 + samples.length * 2, true);
  str(8, "WAVEfmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true); // PCM
  out.setUint16(22, 1, true); // mono
  out.setUint32(24, rate, true);
  out.setUint32(28, rate * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  str(36, "data");
  out.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Uint8Array(out.buffer);
}

function bytesToB64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
