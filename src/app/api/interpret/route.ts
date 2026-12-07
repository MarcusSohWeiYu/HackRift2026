import { config } from "@/config";
import { interpretWithGemini } from "@/lib/ai/gemini";
import { mockInterpret } from "@/lib/ai/mock";
import { buildContext } from "@/lib/ai/prompt";
import { getStore } from "@/lib/store/Store";
import type { InterpretRequest, InterpretResult } from "@/lib/types";

// No `runtime` export: next.config has cacheComponents on, which rejects it (Node.js is the default).
export const maxDuration = 30;

const MAX_IMAGE_CHARS = 4_000_000; // ~3 MB decoded
const MAX_AUDIO_CHARS = 2_800_000; // ~2 MB decoded
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function bad(error: string, status = 400) {
  return Response.json({ error }, { status });
}

/** Returns the validated request, or an error message. */
function validate(body: unknown): InterpretRequest | string {
  if (typeof body !== "object" || body === null) return "Body must be a JSON object";
  const b = body as Record<string, unknown>;
  if (typeof b.image !== "string" || !b.image || b.image.length > MAX_IMAGE_CHARS || !BASE64.test(b.image))
    return "image must be a base64 JPEG string up to ~3 MB";
  const audio = b.audio ?? "";
  if (typeof audio !== "string" || audio.length > MAX_AUDIO_CHARS || (audio && !BASE64.test(audio)))
    return "audio must be a base64 string up to ~2 MB";
  // Drop codec params ("audio/webm;codecs=opus" → "audio/webm").
  const audioMime = typeof b.audioMime === "string" ? b.audioMime.split(";")[0].trim() : "";
  if (audio && !/^audio\/[\w.+-]+$/.test(audioMime)) return "audioMime must be an audio/* type";
  if (b.speechText !== undefined && (typeof b.speechText !== "string" || b.speechText.length > 500))
    return "speechText must be a string up to 500 characters";
  if (b.outputLanguage !== "en" && b.outputLanguage !== "zh") return "outputLanguage must be en or zh";
  if (b.pointing !== undefined && typeof b.pointing !== "boolean") return "pointing must be a boolean";
  const localTime = typeof b.localTime === "string" && b.localTime.length <= 64 ? b.localTime : new Date().toISOString();
  return {
    image: b.image,
    pointing: b.pointing === true,
    audio,
    audioMime,
    speechText: (b.speechText as string | undefined)?.trim() || undefined,
    outputLanguage: b.outputLanguage,
    localTime,
  };
}

export async function POST(request: Request) {
  const started = Date.now();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return bad("Body must be valid JSON");
  }
  const req = validate(body);
  if (typeof req === "string") return bad(req);

  const store = getStore();
  const [profile, history] = await Promise.all([store.getProfile(), store.getHistory(config.interpret.historyLimit)]);
  const apiKey = process.env.GEMINI_API_KEY;

  let result: InterpretResult;
  if (!apiKey) {
    result = mockInterpret({ speechText: req.speechText, pointing: req.pointing, profile });
  } else {
    try {
      const context = buildContext({ ...req, profile, history, hasAudio: !!req.audio });
      result = { ...(await interpretWithGemini({ ...req, apiKey, context })), source: "gemini" };
    } catch (e) {
      // Message only: never log the key or the base64 payloads.
      console.error("interpret: Gemini failed:", e instanceof Error ? e.message : String(e));
      return bad("Sorry, try again.", 502);
    }
  }
  return Response.json({ ...result, latencyMs: Date.now() - started });
}
