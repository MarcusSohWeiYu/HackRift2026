// Server only. Optional cloud voice (D-019): generated ahead for the sentence on screen, so a nod plays
// at once. Audio is keyed by voice + text, so a sentence started early (clear speech, D-034) is reused.
// Only the shown sentence is made: Gemini TTS allows 10 requests a minute on Tier 1.
// TTS_PROVIDER picks it; without it (or its key) everything stays "none" and the speaking phone uses
// its built-in voice instead. Never logs keys or text.
import { GoogleGenAI } from "@google/genai";
import { CLOUD_VOICE, VOICES } from "@/config";
import { allowGeminiCalls } from "@/lib/ai/budget";
import type { Lang, TtsStatus } from "@/lib/types";
import { louder } from "./loudness";

const REQUEST_TIMEOUT_MS = 8000;
/** After a failure (quota, timeout), skip the cloud voice for a while so phones fall back at once. */
const COOLDOWN_MS = 60_000;
export const AUDIO_WAIT_MS = 12_000;

type Audio = { data: ArrayBuffer; mime: string };
type Entry = { status: Exclude<TtsStatus, "none">; audio: Promise<Audio | null>; text: string; voice: string; run: number };

const g = globalThis as typeof globalThis & { __vocaTts?: Map<string, Entry>; __vocaVoice?: string; __vocaTtsDownUntil?: number };
// Older runs' audio is dropped when a new run starts.
const cache = (g.__vocaTts ??= new Map());

const voice = () => g.__vocaVoice ?? process.env.GEMINI_TTS_VOICE ?? "Charon";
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
  if (process.env.TTS_PROVIDER === "elevenlabs" && process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID) return "elevenlabs";
  return process.env.GEMINI_API_KEY ? "gemini" : null;
}

export const voiceOn = () => provider() !== null;

function start(key: string, text: string, v: string, run: number, onChange: () => void) {
  const p = provider()!;
  const generate = p === "gemini" ? (t: string) => gemini(t, v) : elevenlabs;
  const entry: Entry = { status: "pending", audio: Promise.resolve(null), text, voice: v, run };
  // In cooldown, or over the daily Gemini cap: fail now so the phone uses its built-in voice.
  if (Date.now() < (g.__vocaTtsDownUntil ?? 0) || (p === "gemini" && !allowGeminiCalls())) {
    entry.status = "failed";
    cache.set(key, entry);
    queueMicrotask(onChange);
    return;
  }
  // One retry: a single slow or failed call shouldn't cost the sentence its voice.
  entry.audio = generate(text)
    .catch(() => generate(text))
    .then(
      (a) => ((entry.status = "ready"), onChange(), a),
      (e) => {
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
async function gemini(text: string, v: string): Promise<Audio> {
  genai ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { apiVersion: "v1beta" } });
  const interaction = await genai.interactions.create(
    {
      model: process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts",
      input: [{ type: "user_input", content: [{ type: "text", text }] }],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice: v }] },
    } as Parameters<GoogleGenAI["interactions"]["create"]>[0],
    { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
  );
  const out = (interaction as { output_audio?: { data?: string; mime_type?: string; sample_rate?: number } }).output_audio;
  if (!out?.data) throw new Error("Gemini TTS returned no audio");
  const bytes = Buffer.from(out.data, "base64");
  const mime = out.mime_type ?? "audio/wav";
  // Raw PCM (audio/l16) needs a WAV header before a browser can play it.
  if (/l16|pcm/i.test(mime)) return { data: wav(Buffer.from(louder(bytes)), out.sample_rate ?? 24000), mime: "audio/wav" };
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

/** Starts generating `text` unless it's already made or in flight. `onChange` fires when it settles. */
export function pregenerate(run: number, text: string, lang: Lang, onChange: () => void = () => {}) {
  if (!provider() || !text) return;
  for (const [key, e] of cache) if (e.run < run) cache.delete(key);
  const key = keyOf(text, lang);
  const e = cache.get(key);
  if (e) void e.audio.then(onChange); // already started (e.g. early, from step 1): still tell this caller
  else start(key, text, voice(), run, onChange);
}

export function ttsStatuses(texts: string[], lang: Lang): TtsStatus[] {
  return texts.map((t) => cache.get(keyOf(t, lang))?.status ?? "none");
}

/** The audio, waiting up to AUDIO_WAIT_MS for one still in flight; null when missing or failed. */
export async function getAudio(run: number, text: string, lang: Lang, v = voice()): Promise<Audio | null> {
  if (!provider()) return null;
  const key = keyOf(text, lang, v);
  let entry = cache.get(key);
  // Not made yet (a voice sample, or a sentence nobody showed) or failed before: make it now.
  if (!entry || (entry.status === "failed" && Date.now() >= (g.__vocaTtsDownUntil ?? 0))) {
    start(key, text, v, run, () => {});
    entry = cache.get(key)!;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => (timer = setTimeout(resolve, AUDIO_WAIT_MS, null)));
  const audio = await Promise.race([entry.audio, timeout]);
  clearTimeout(timer);
  return audio;
}
