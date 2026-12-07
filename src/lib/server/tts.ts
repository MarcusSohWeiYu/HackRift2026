// Server only. Optional cloud voice (D-019): pre-generated for every candidate as soon as a result
// arrives, so a nod plays instantly. TTS_PROVIDER picks it; without it (or its key) everything stays
// "none" and nothing is spoken (no browser voice, D-027). Never logs keys or text.
import { GoogleGenAI } from "@google/genai";
import type { Lang, TtsStatus } from "@/lib/types";

const REQUEST_TIMEOUT_MS = 8000;
export const AUDIO_WAIT_MS = 12_000;

type Audio = { data: ArrayBuffer; mime: string };
type Entry = { status: Exclude<TtsStatus, "none">; audio: Promise<Audio | null>; text: string };

const g = globalThis as typeof globalThis & { __vocaTts?: Map<string, Entry> };
// One run's audio at a time; older runs are dropped when a new one starts.
const cache = (g.__vocaTts ??= new Map());

const keyOf = (run: number, index: number, lang: Lang) => `${run}:${index}:${lang}`;

type Provider = "gemini" | "elevenlabs";
function provider(): Provider | null {
  // Gemini is the voice whenever there's a key (Jeff, 2026-12-08: no browser voice, even when testing).
  if (process.env.TTS_PROVIDER === "elevenlabs" && process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID) return "elevenlabs";
  return process.env.GEMINI_API_KEY ? "gemini" : null;
}

export const voiceOn = () => provider() !== null;

function start(key: string, text: string, onChange: () => void) {
  const p = provider()!;
  const generate = p === "gemini" ? gemini : elevenlabs;
  const entry: Entry = { status: "pending", audio: Promise.resolve(null), text };
  // One retry: a single slow or failed call shouldn't cost the sentence its voice.
  entry.audio = generate(text)
    .catch(() => generate(text))
    .then(
      (a) => ((entry.status = "ready"), onChange(), a),
      (e) => {
        console.error(`tts (${p}):`, e instanceof Error ? e.message : String(e));
        entry.status = "failed";
        onChange();
        return null;
      },
    );
  cache.set(key, entry);
}

export function audioUrl(run: number, index: number, lang: Lang) {
  return `/api/tts?run=${run}&i=${index}&lang=${lang}`;
}

// ElevenLabs: lowest-latency REST model, built-in voice, plain fetch (no SDK).
async function elevenlabs(text: string): Promise<Audio> {
  const voice = encodeURIComponent(process.env.ELEVENLABS_VOICE_ID!);
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY!, "content-type": "application/json", accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: process.env.ELEVENLABS_MODEL || "eleven_flash_v2_5" }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`ElevenLabs HTTP ${res.status}`);
  return { data: await res.arrayBuffer(), mime: "audio/mpeg" };
}

// Gemini TTS via the Interactions API (aistudio.google.com/docs/speech-generation, 2026-12-07).
let genai: GoogleGenAI | undefined;
async function gemini(text: string): Promise<Audio> {
  genai ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { apiVersion: "v1beta" } });
  const interaction = await genai.interactions.create(
    {
      model: process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts",
      input: [{ type: "user_input", content: [{ type: "text", text }] }],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice: process.env.GEMINI_TTS_VOICE || "Charon" }] },
    } as Parameters<GoogleGenAI["interactions"]["create"]>[0],
    { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
  );
  const out = (interaction as { output_audio?: { data?: string; mime_type?: string; sample_rate?: number } }).output_audio;
  if (!out?.data) throw new Error("Gemini TTS returned no audio");
  const bytes = Buffer.from(out.data, "base64");
  const mime = out.mime_type ?? "audio/wav";
  // Raw PCM (audio/l16) needs a WAV header before a browser can play it.
  if (/l16|pcm/i.test(mime)) return { data: wav(bytes, out.sample_rate ?? 24000), mime: "audio/wav" };
  return { data: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, mime };
}

/** 16-bit mono PCM → WAV. */
function wav(pcm: Buffer, rate: number): ArrayBuffer {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  const out = Buffer.concat([h, pcm]);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer;
}

/** Starts generating any missing audio for `texts`, in parallel. `onChange` fires as each one settles. */
export function pregenerate(run: number, texts: string[], lang: Lang, onChange: () => void) {
  if (!provider()) return;
  for (const key of cache.keys()) if (Number(key.split(":")[0]) < run) cache.delete(key);
  texts.forEach((text, i) => {
    const key = keyOf(run, i, lang);
    if (!cache.has(key)) start(key, text, onChange);
  });
}

export function ttsStatuses(run: number, lang: Lang, count: number): TtsStatus[] {
  return Array.from({ length: count }, (_, i) => cache.get(keyOf(run, i, lang))?.status ?? "none");
}

/** The audio, waiting up to AUDIO_WAIT_MS for one still in flight; null when missing or failed. */
export async function getAudio(run: number, index: number, lang: Lang): Promise<Audio | null> {
  const key = keyOf(run, index, lang);
  let entry = cache.get(key);
  if (!entry) return null;
  if (entry.status === "failed" && provider()) {
    start(key, entry.text, () => {}); // asked for again: try once more instead of going silent
    entry = cache.get(key)!;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => (timer = setTimeout(resolve, AUDIO_WAIT_MS, null)));
  const audio = await Promise.race([entry.audio, timeout]);
  clearTimeout(timer);
  return audio;
}
