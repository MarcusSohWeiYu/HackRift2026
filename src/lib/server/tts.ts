// Server only. Optional cloud voice (D-019): generated ahead for the sentence on screen, so a nod plays
// at once. Audio is keyed by voice + text, so a sentence started early (clear speech, D-034) is reused.
// Only the shown sentence is made: Gemini TTS allows 10 requests a minute on Tier 1.
// TTS_PROVIDER picks it; without it (or its key) everything stays "none" and the speaking phone uses
// its built-in voice instead. Never logs keys or text.
import { GoogleGenAI } from "@google/genai";
import { CLOUD_VOICE, VOICES } from "@/config";
import { allowGeminiCalls } from "@/lib/ai/budget";
import type { Lang, TtsStatus } from "@/lib/types";
import { louder, STREAM_GAIN } from "./loudness";

const REQUEST_TIMEOUT_MS = 12_000; // whole streamed clip
/** After a failure (quota, timeout), skip the cloud voice for a while so phones fall back at once. */
const COOLDOWN_MS = 60_000;
export const AUDIO_WAIT_MS = 12_000;

type Audio = { data: ArrayBuffer; mime: string };
/** `pcm`: Gemini's audio so far (boosted 16-bit PCM), so a phone can start playing before it's finished. */
type Entry = {
  status: Exclude<TtsStatus, "none">;
  audio: Promise<Audio | null>;
  text: string;
  voice: string;
  run: number;
  pcm: Uint8Array[];
  listeners: Set<(chunk: Uint8Array | null) => void>;
};
const CACHE_MAX = 100;
const PCM_RATE = 24000;

const g = globalThis as typeof globalThis & { __vocaTts?: Map<string, Entry>; __vocaVoice?: string; __vocaTtsDownUntil?: number };
// Kept across runs, so a sentence said again plays at once; the oldest go first past CACHE_MAX.
const cache = (g.__vocaTts ??= new Map());

const voice = () => g.__vocaVoice ?? VOICES[0].name;
const voiceOf = (name: string) => VOICES.find((x) => x.name === name) ?? VOICES[0];
/** The wearer's chosen Gemini voice (picked on the companion). Returns false for an unknown name. */
export function setVoice(name: string) {
  if (!VOICES.some((v) => v.name === name)) return false;
  g.__vocaVoice = name;
  return true;
}

const keyOf = (text: string, lang: Lang, v = voice()) => `${v}:${lang}:${text}`;

type Provider = "gemini" | "elevenlabs";
function provider(): Provider | null {
  if (!CLOUD_VOICE) return null;
  // Gemini is the voice whenever there's a key; the phone's built-in voice is only the fallback (D-042).
  if (process.env.TTS_PROVIDER === "elevenlabs" && process.env.ELEVENLABS_API_KEY) return "elevenlabs";
  return process.env.GEMINI_API_KEY ? "gemini" : null;
}

export const voiceOn = () => provider() !== null;

function start(key: string, text: string, v: string, run: number, onChange: () => void) {
  const p = provider()!;
  const entry: Entry = { status: "pending", audio: Promise.resolve(null), text, voice: v, run, pcm: [], listeners: new Set() };
  const emit = (c: Uint8Array | null) => {
    if (c) entry.pcm.push(c);
    for (const l of entry.listeners) l(c);
  };
  const generate = p === "gemini" ? (t: string) => gemini(t, voiceOf(v).gemini, emit) : (t: string) => elevenlabs(t, voiceOf(v).eleven);
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  // In cooldown, or over the daily Gemini cap: fail now so the phone uses its built-in voice.
  if (Date.now() < (g.__vocaTtsDownUntil ?? 0) || (p === "gemini" && !allowGeminiCalls())) {
    entry.status = "failed";
    cache.set(key, entry);
    queueMicrotask(onChange);
    return;
  }
  // One retry: a single slow or failed call shouldn't cost the sentence its voice (unless phones already got part of it).
  entry.audio = generate(text)
    .catch((e) => {
      if (entry.pcm.length) throw e;
      return generate(text);
    })
    .then(
      (a) => ((entry.status = "ready"), emit(null), onChange(), a),
      (e) => {
        emit(null);
        console.error(`tts (${p}):`, e instanceof Error ? e.message : String(e));
        g.__vocaTtsDownUntil = Date.now() + COOLDOWN_MS;
        entry.status = "failed";
        onChange();
        return null;
      },
    );
  cache.set(key, entry);
}

export function audioUrl(run: number, index: number, lang: Lang) {
  // v lets the phone key its saved copy by voice + language + text.
  return `/api/tts?run=${run}&i=${index}&lang=${lang}&v=${encodeURIComponent(voice())}`;
}

// ElevenLabs: lowest-latency REST model (~0.2 s), built-in voice, plain fetch (no SDK). Raw PCM so it
// gets the same loudness boost as Gemini (its MP3 is ~8 dB quieter).
async function elevenlabs(text: string, id: string): Promise<Audio> {
  const voice = encodeURIComponent(id);
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=pcm_24000`, {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY!, "content-type": "application/json" },
    body: JSON.stringify({ text, model_id: process.env.ELEVENLABS_MODEL || "eleven_flash_v2_5" }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`ElevenLabs HTTP ${res.status}`);
  return { data: wav(Buffer.from(louder(new Uint8Array(await res.arrayBuffer()))), PCM_RATE), mime: "audio/wav" };
}

// Gemini TTS via the Interactions API, streamed (aistudio.google.com/docs/speech-generation, 2026-12-07):
// first audio in ~3 s instead of the whole clip in ~6 s. Each chunk goes to `onChunk` as it arrives.
let genai: GoogleGenAI | undefined;
async function gemini(text: string, v: string, onChunk: (pcm: Uint8Array) => void): Promise<Audio> {
  genai ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { apiVersion: "v1beta" } });
  const stream = await genai.interactions.create(
    {
      model: process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts",
      stream: true,
      input: [{ type: "user_input", content: [{ type: "text", text }] }],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice: v }] },
    } as Parameters<GoogleGenAI["interactions"]["create"]>[0],
    { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
  );
  const parts: Buffer[] = [];
  for await (const ev of stream as AsyncIterable<{ event_type?: string; delta?: { data?: string; mime_type?: string } }>) {
    const d = ev.event_type === "step.delta" ? ev.delta : undefined;
    if (!d?.data) continue;
    if (d.mime_type && !/l16|pcm/i.test(d.mime_type)) throw new Error(`Gemini TTS sent ${d.mime_type}, expected PCM`);
    const pcm = Buffer.from(d.data, "base64");
    parts.push(pcm);
    onChunk(louder(pcm.subarray(0, pcm.length & ~1), STREAM_GAIN));
  }
  if (!parts.length) throw new Error("Gemini TTS returned no audio");
  return { data: wav(Buffer.from(louder(Buffer.concat(parts))), PCM_RATE), mime: "audio/wav" };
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

/** Starts generating `text` unless it's already made or in flight. `onChange` fires when it settles. */
export function pregenerate(run: number, text: string, lang: Lang, onChange: () => void = () => {}) {
  if (!provider() || !text) return;
  const key = keyOf(text, lang);
  const e = cache.get(key);
  if (e) void e.audio.then(onChange); // already started (e.g. early, from step 1): still tell this caller
  else start(key, text, voice(), run, onChange);
}

export function ttsStatuses(texts: string[], lang: Lang): TtsStatus[] {
  return texts.map((t) => cache.get(keyOf(t, lang))?.status ?? "none");
}

/** The cache entry for this sentence, started now if it was never made (a voice sample) or failed earlier. */
function entryFor(run: number, text: string, lang: Lang, v: string) {
  const key = keyOf(text, lang, v);
  const entry = cache.get(key);
  if (entry && !(entry.status === "failed" && Date.now() >= (g.__vocaTtsDownUntil ?? 0))) return entry;
  start(key, text, v, run, () => {});
  return cache.get(key)!;
}

/** Gemini's 16-bit PCM (24 kHz mono) as it's made: what's ready so far at once, then the rest live. Null without Gemini. */
export function streamAudio(run: number, text: string, lang: Lang, v = voice()): ReadableStream<Uint8Array> | null {
  if (provider() !== "gemini") return null;
  const entry = entryFor(run, text, lang, v);
  if (entry.status === "failed") return null;
  let listener: (c: Uint8Array | null) => void = () => {};
  return new ReadableStream({
    start(ctrl) {
      for (const c of entry.pcm) ctrl.enqueue(c);
      if (entry.status !== "pending") return ctrl.close();
      listener = (c) => {
        if (c) return ctrl.enqueue(c);
        entry.listeners.delete(listener);
        ctrl.close();
      };
      entry.listeners.add(listener);
    },
    cancel: () => void entry.listeners.delete(listener),
  });
}

/** The audio, waiting up to AUDIO_WAIT_MS for one still in flight; null when missing or failed. */
export async function getAudio(run: number, text: string, lang: Lang, v = voice()): Promise<Audio | null> {
  if (!provider()) return null;
  const entry = entryFor(run, text, lang, v);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => (timer = setTimeout(resolve, AUDIO_WAIT_MS, null)));
  const audio = await Promise.race([entry.audio, timeout]);
  clearTimeout(timer);
  return audio;
}
