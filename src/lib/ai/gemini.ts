// Server only: imported from route handlers and src/lib/server, never from client components.
import { GoogleGenAI, ThinkingLevel, type GenerateContentConfig, type Part } from "@google/genai";
import { config } from "@/config";
import type { Candidate, InterpretResult, Urgency } from "@/lib/types";
import { parsePartialJson } from "./partialJson";
import { SYSTEM_PROMPT } from "./prompt";

// Fastest current model (DECISIONS D-015; ai.google.dev models page, checked 2026-12-07).
// For more accuracy: GEMINI_MODEL=gemini-4-hydrogen with GEMINI_THINKING_LEVEL=low.
export const DEFAULT_MODEL = "gemini-3.5-flash-lite";

const URGENCIES: Urgency[] = ["none", "discomfort", "help"];
const STRING_KEYS = ["transcript_guess", "detected_object", "profile_hint", "reasoning_short"] as const;
const str = { type: "string" };

// propertyOrdering = display order, so the streamed fields fill panels ② and ③ top to bottom.
const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    transcript_guess: str,
    detected_object: str,
    profile_hint: str,
    candidates: {
      type: "array",
      minItems: 1,
      maxItems: 3,
      items: {
        type: "object",
        properties: { text: str, icon: str, confidence: { type: "number", minimum: 0, maximum: 1 } },
        required: ["text", "icon", "confidence"],
        propertyOrdering: ["text", "icon", "confidence"],
      },
    },
    urgency: { type: "string", enum: URGENCIES },
    reasoning_short: str,
    finger_seen: { type: "boolean", description: "true only if the wearer's finger/hand or the red marker is visibly on one item" },
    mode: { type: "string", enum: ["reply", "request"] },
    partner_said: { type: "string", description: "the other person's words in this clip, or empty" },
    wearer_said: { type: "string", description: "the wearer's own sounds/words in this clip, as heard" },
    clear: { type: "boolean", description: "true if wearer_said is already a clear, complete, sensible sentence" },
    visible_items: { type: "array", items: str, maxItems: 20 },
  },
  required: ["transcript_guess", "detected_object", "profile_hint", "candidates", "urgency", "reasoning_short"],
  propertyOrdering: ["transcript_guess", "mode", "partner_said", "wearer_said", "clear", "visible_items", "finger_seen", "detected_object", "profile_hint", "candidates", "urgency", "reasoning_short"],
};

/** Returns the result if it has the InterpretResult shape, else null. */
export function parseResult(json: string | undefined): InterpretResult | null {
  let r: Record<string, unknown>;
  try {
    r = JSON.parse(json ?? "");
  } catch {
    return null;
  }
  const c = r?.candidates;
  const ok =
    STRING_KEYS.every((k) => typeof r[k] === "string") &&
    URGENCIES.includes(r.urgency as Urgency) &&
    Array.isArray(c) &&
    c.length >= 1 &&
    c.length <= 3 &&
    c.every(
      (x) =>
        typeof x?.text === "string" &&
        typeof x.icon === "string" &&
        typeof x.confidence === "number" &&
        Number.isFinite(x.confidence),
    );
  return ok ? (r as InterpretResult) : null;
}

/** The well-typed fields of a streaming answer. Candidates appear once their English text has started. */
export function toPartialResult(value: unknown): Partial<InterpretResult> | null {
  if (typeof value !== "object" || value === null) return null;
  const r = value as Record<string, unknown>;
  const out: Partial<InterpretResult> = {};
  for (const k of STRING_KEYS) if (typeof r[k] === "string") out[k] = r[k] as string;
  if (URGENCIES.includes(r.urgency as Urgency)) out.urgency = r.urgency as Urgency;
  if (Array.isArray(r.candidates))
    out.candidates = r.candidates
      .filter((x): x is Record<string, unknown> => typeof x?.text === "string")
      .slice(0, 3)
      .map(
        (x): Candidate => ({
          text: x.text as string,
          icon: typeof x.icon === "string" ? x.icon : "",
          confidence: typeof x.confidence === "number" ? x.confidence : 0,
        }),
      );
  return out;
}

function thinkingConfig(): GenerateContentConfig["thinkingConfig"] {
  const level = process.env.GEMINI_THINKING_LEVEL?.trim().toUpperCase();
  if (!level) return undefined;
  if (!Object.values(ThinkingLevel).includes(level as ThinkingLevel)) {
    console.warn(`interpret: ignoring unknown GEMINI_THINKING_LEVEL "${level}"`);
    return undefined;
  }
  return { thinkingLevel: level as ThinkingLevel };
}

const TRANSCRIBE_PROMPT = `Transcribe exactly what is said in this audio clip, word for word.
Do not guess, correct, complete or interpret. No context is given on purpose.
The speakers speak English: write English words only, never translate.
If a word is unclear, write the sounds you hear (e.g. "co... cof..."). Keep fillers and repeats.
If two people speak, write "Partner: ... / Wearer: ..." (the wearer is usually the slower, less clear voice, and usually last).
If nothing is said, transcript is "".
Also judge only by how it SOUNDS: wearer_fluent = true if the wearer (or the only speaker) spoke at a
normal pace, clearly articulated, every word easy to make out. false if slurred, slow, effortful,
mumbled, broken or any word was a guess.`;

const TRANSCRIBE_SCHEMA = {
  type: "object",
  properties: { transcript: { type: "string" }, wearer_fluent: { type: "boolean" } },
  required: ["transcript", "wearer_fluent"],
};

export type Heard = { text: string; fluent: boolean };

/**
 * Step 1 (D-028): hear the words with no profile, menu or vocabulary in view, so context can't
 * change what was heard. Also says whether the speech SOUNDED fluent (D-034: only fluent, clear
 * speech is spoken without asking). Returns "" / not fluent on other failures; step 2 still has the audio.
 * Swappable (D-054): another speech model can replace this by returning the same { text, fluent }.
 */
export async function transcribeAudio(input: { apiKey: string; audio: string; audioMime: string }): Promise<Heard> {
  const ai = new GoogleGenAI({ apiKey: input.apiKey });
  try {
    const res = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
      contents: [{ role: "user", parts: [{ inlineData: { mimeType: input.audioMime, data: input.audio } }] }],
      config: {
        systemInstruction: TRANSCRIBE_PROMPT,
        responseMimeType: "application/json",
        responseJsonSchema: TRANSCRIBE_SCHEMA,
        // Same clip -> same hearing (D-056). Temperature is ignored by Gemini 3.5+, a fixed seed isn't.
        seed: 42,
        abortSignal: AbortSignal.timeout(config.interpret.timeoutMs),
      },
    });
    const r = JSON.parse(res.text ?? "{}") as { transcript?: unknown; wearer_fluent?: unknown };
    return { text: typeof r.transcript === "string" ? r.transcript.trim().slice(0, 500) : "", fluent: r.wearer_fluent === true };
  } catch (e) {
    console.error("transcribe: failed:", e instanceof Error ? e.message : String(e));
    // A 4xx (out of credits, bad key) fails step 2 too: throw so the wearer isn't told "I didn't catch that".
    const status = (e as { status?: number }).status ?? 0;
    if (status >= 400 && status < 500) throw e;
    return { text: "", fluent: false };
  }
}

/** Streams the answer, calling onPartial as fields arrive. Retries once (SPEC §9.8); throws on the second failure. */
export async function interpretWithGemini(
  input: { apiKey: string; image?: string; audio: string; audioMime: string; context: string },
  onPartial?: (partial: Partial<InterpretResult>) => void,
): Promise<InterpretResult> {
  const ai = new GoogleGenAI({ apiKey: input.apiKey });
  const parts: Part[] = input.image ? [{ inlineData: { mimeType: "image/jpeg", data: input.image } }] : [];
  // webm/opus goes as-is (D-015).
  if (input.audio) parts.push({ inlineData: { mimeType: input.audioMime, data: input.audio } });
  parts.push({ text: input.context });
  const thinking = thinkingConfig();

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const signal = AbortSignal.timeout(config.interpret.timeoutMs);
    try {
      const stream = await ai.models.generateContentStream({
        model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
        contents: [{ role: "user", parts }],
        config: {
          systemInstruction: SYSTEM_PROMPT,
          responseMimeType: "application/json",
          responseJsonSchema: RESPONSE_SCHEMA,
          abortSignal: signal,
          ...(thinking && { thinkingConfig: thinking }),
        },
      });
      let text = "";
      for await (const chunk of stream) {
        signal.throwIfAborted();
        text += chunk.text ?? "";
        const partial = onPartial && toPartialResult(parsePartialJson(text));
        if (partial) onPartial(partial);
      }
      const result = parseResult(text);
      if (result) return result;
      lastError = new Error("Gemini returned invalid JSON");
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}
