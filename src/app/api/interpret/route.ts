import { INTERPRET_FAILED, interpret } from "@/lib/ai/interpret";
import { audioMimeOf, isBase64, MAX_AUDIO_CHARS, MAX_IMAGE_CHARS, MAX_SPEECH_CHARS, readBody } from "@/lib/server/validate";
import type { InterpretRequest } from "@/lib/types";

// POST /api/interpret — one-shot interpretation (eval harness). Same code as the live pipeline, without
// touching session state. No `runtime` export: next.config has cacheComponents on, which rejects it.

/** Returns the validated request, or an error message. */
function validate(body: unknown): InterpretRequest | string {
  if (typeof body !== "object" || body === null) return "Body must be a JSON object";
  const b = body as Record<string, unknown>;
  if (!isBase64(b.image, MAX_IMAGE_CHARS)) return "image must be a base64 JPEG string up to ~3 MB";
  const audio = b.audio ?? "";
  if (audio !== "" && !isBase64(audio, MAX_AUDIO_CHARS)) return "audio must be a base64 string up to ~2 MB";
  const audioMime = audio ? audioMimeOf(b.audioMime) : "";
  if (audioMime === null) return "audioMime must be an audio/* type";
  if (b.speechText !== undefined && (typeof b.speechText !== "string" || b.speechText.length > MAX_SPEECH_CHARS))
    return `speechText must be a string up to ${MAX_SPEECH_CHARS} characters`;
  if (b.outputLanguage !== "en" && b.outputLanguage !== "zh") return "outputLanguage must be en or zh";
  if (b.pointing !== undefined && typeof b.pointing !== "boolean") return "pointing must be a boolean";
  const localTime = typeof b.localTime === "string" && b.localTime.length <= 64 ? b.localTime : new Date().toISOString();
  return {
    image: b.image as string,
    pointing: b.pointing === true,
    audio: audio as string,
    audioMime,
    speechText: (b.speechText as string | undefined)?.trim() || undefined,
    outputLanguage: b.outputLanguage,
    localTime,
  };
}

export async function POST(request: Request) {
  const req = await readBody(request, validate);
  if (req instanceof Response) return req;
  try {
    return Response.json(await interpret(req));
  } catch {
    return Response.json({ error: INTERPRET_FAILED }, { status: 502 });
  }
}
