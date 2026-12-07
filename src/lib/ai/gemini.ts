// Server only: imported from src/app/api/* route handlers, never from client components.
import { GoogleGenAI, type Part } from "@google/genai";
import { config } from "@/config";
import type { InterpretResult, Urgency } from "@/lib/types";
import { SYSTEM_PROMPT } from "./prompt";

// Current stable Flash model per ai.google.dev/gemini-api/docs/models (checked 2026-12).
export const DEFAULT_MODEL = "gemini-3.8-flash";

const URGENCIES: Urgency[] = ["none", "discomfort", "help"];
const str = { type: "string" };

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
        properties: { text: str, text_zh: str, icon: str, confidence: { type: "number", minimum: 0, maximum: 1 } },
        required: ["text", "text_zh", "icon", "confidence"],
      },
    },
    urgency: { type: "string", enum: URGENCIES },
    reasoning_short: str,
  },
  required: ["transcript_guess", "detected_object", "profile_hint", "candidates", "urgency", "reasoning_short"],
};

/** Returns the result if it has the InterpretResult shape, else null. */
export function parseResult(json: string | undefined): InterpretResult | null {
  let r: Record<string, unknown>;
  try {
    r = JSON.parse(json ?? "");
  } catch {
    return null;
  }
  const strings = ["transcript_guess", "detected_object", "profile_hint", "reasoning_short"] as const;
  const c = r?.candidates;
  const ok =
    strings.every((k) => typeof r[k] === "string") &&
    URGENCIES.includes(r.urgency as Urgency) &&
    Array.isArray(c) &&
    c.length >= 1 &&
    c.length <= 3 &&
    c.every(
      (x) =>
        typeof x?.text === "string" &&
        typeof x.text_zh === "string" &&
        typeof x.icon === "string" &&
        typeof x.confidence === "number" &&
        Number.isFinite(x.confidence),
    );
  return ok ? (r as InterpretResult) : null;
}

export async function interpretWithGemini(input: {
  apiKey: string;
  image: string;
  audio: string;
  audioMime: string;
  context: string;
}): Promise<InterpretResult> {
  const ai = new GoogleGenAI({ apiKey: input.apiKey });
  const parts: Part[] = [{ inlineData: { mimeType: "image/jpeg", data: input.image } }];
  if (input.audio) parts.push({ inlineData: { mimeType: input.audioMime, data: input.audio } });
  parts.push({ text: input.context });

  let lastError: unknown;
  // Retry once on timeout, API error or invalid JSON (SPEC §9.8).
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
        contents: [{ role: "user", parts }],
        config: {
          systemInstruction: SYSTEM_PROMPT,
          responseMimeType: "application/json",
          responseJsonSchema: RESPONSE_SCHEMA,
          abortSignal: AbortSignal.timeout(config.interpret.timeoutMs),
        },
      });
      const result = parseResult(res.text);
      if (result) return result;
      lastError = new Error("Gemini returned invalid JSON");
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}
