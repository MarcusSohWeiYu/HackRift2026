// Server only. Patient's-voice audio (D-016): ElevenLabs, pre-generated for every candidate as soon as
// a result arrives, so a nod plays instantly. Without keys everything stays "none" and the dashboard
// falls back to speechSynthesis. Never logs the key or the text.
import type { Lang, TtsStatus } from "@/lib/types";

// Lowest-latency REST TTS model (~100 ms median, 32 languages incl. zh): elevenlabs.io/docs/overview/models, 2026-12-07.
const DEFAULT_MODEL = "eleven_flash_v2_5";
const OUTPUT_FORMAT = "mp3_44100_64";
const REQUEST_TIMEOUT_MS = 8000;
export const AUDIO_WAIT_MS = 3000;

type Entry = { status: Exclude<TtsStatus, "none">; audio: Promise<ArrayBuffer | null> };

const g = globalThis as typeof globalThis & { __vocaTts?: Map<string, Entry> };
// One run's audio at a time; older runs are dropped when a new one starts.
const cache = (g.__vocaTts ??= new Map());

const keyOf = (run: number, index: number, lang: Lang) => `${run}:${index}:${lang}`;

export const ttsEnabled = () => !!(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID);

export function audioUrl(run: number, index: number, lang: Lang) {
  return `/api/tts?run=${run}&i=${index}&lang=${lang}`;
}

async function generate(text: string): Promise<ArrayBuffer> {
  const voice = encodeURIComponent(process.env.ELEVENLABS_VOICE_ID!);
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=${OUTPUT_FORMAT}`, {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY!, "content-type": "application/json", accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: process.env.ELEVENLABS_MODEL || DEFAULT_MODEL }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`ElevenLabs HTTP ${res.status}`);
  return res.arrayBuffer();
}

/** Starts generating any missing audio for `texts`, in parallel. `onChange` fires as each one settles. */
export function pregenerate(run: number, texts: string[], lang: Lang, onChange: () => void) {
  if (!ttsEnabled()) return;
  for (const key of cache.keys()) if (Number(key.split(":")[0]) < run) cache.delete(key);
  texts.forEach((text, i) => {
    const key = keyOf(run, i, lang);
    if (cache.has(key)) return;
    const entry: Entry = { status: "pending", audio: Promise.resolve(null) };
    entry.audio = generate(text).then(
      (buf) => ((entry.status = "ready"), onChange(), buf),
      (e) => {
        console.error("tts:", e instanceof Error ? e.message : String(e));
        entry.status = "failed";
        onChange();
        return null;
      },
    );
    cache.set(key, entry);
  });
}

export function ttsStatuses(run: number, lang: Lang, count: number): TtsStatus[] {
  return Array.from({ length: count }, (_, i) => cache.get(keyOf(run, i, lang))?.status ?? "none");
}

/** The audio, waiting up to AUDIO_WAIT_MS for one still in flight; null when missing or failed. */
export async function getAudio(run: number, index: number, lang: Lang): Promise<ArrayBuffer | null> {
  const entry = cache.get(keyOf(run, index, lang));
  if (!entry) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => (timer = setTimeout(resolve, AUDIO_WAIT_MS, null)));
  const audio = await Promise.race([entry.audio, timeout]);
  clearTimeout(timer);
  return audio;
}
