// Browser only. An uploaded audio file -> a short 16 kHz mono WAV clip, sent like a mic recording.

export const MAX_CLIP_SEC = 30;
const RATE = 16000;

/** Cuts [startSec, startSec + lengthSec] (max 30 s) out of any file the browser can decode. */
export async function fileToClip(
  file: File,
  startSec = 0,
  lengthSec = MAX_CLIP_SEC,
): Promise<{ audio: string; mime: string; sec: number }> {
  const ctx = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(await file.arrayBuffer());
  } finally {
    void ctx.close();
  }
  const start = Math.min(Math.max(0, startSec), decoded.duration);
  const sec = Math.min(
    Math.max(0.3, lengthSec || MAX_CLIP_SEC),
    MAX_CLIP_SEC,
    decoded.duration - start,
  );
  if (!(sec > 0.2))
    throw new Error("That part of the file is empty. Check the start time.");

  // Resample + mix to mono by rendering the slice offline.
  const offline = new OfflineAudioContext(1, Math.ceil(sec * RATE), RATE);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start(0, start, sec);
  const pcm = (await offline.startRendering()).getChannelData(0);

  // 16-bit PCM WAV.
  const view = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const str = (o: number, s: string) =>
    [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  str(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  str(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  pcm.forEach((v, i) =>
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true),
  );

  const bytes = new Uint8Array(view.buffer);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { audio: btoa(bin), mime: "audio/wav", sec };
}
