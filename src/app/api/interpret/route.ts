import { INTERPRET_FAILED, interpret, SYSTEM_ERRORS } from "@/lib/ai/interpret";
import { audioMimeOf, isBase64, MAX_AUDIO_CHARS, MAX_IMAGE_CHARS, MAX_SPEECH_CHARS, readBody } from "@/lib/server/validate";
import type { InterpretRequest } from "@/lib/types";

// POST /api/interpret — one-shot interpretation (eval harness). Same code as the live pipeline, without
// touching session state. No `runtime` export: next.config has cacheComponents on, which rejects it.

/** Returns the validated request, or an error message. */
function validate(body: unknown): InterpretRequest | string {
  if (typeof body !== "object" || body === null) return "Body must be a JSON object";
  const b = body as Record<string, unknown>;
  if (b.image !== undefined && !isBase64(b.image, MAX_IMAGE_CHARS)) return "image must be a base64 JPEG string up to ~3 MB";
  const audio = b.audio ?? "";
  if (audio !== "" && !isBase64(audio, MAX_AUDIO_CHARS)) return "audio must be a base64 string up to ~2 MB";
  const audioMime = audio ? audioMimeOf(b.audioMime) : "";
  if (audioMime === null) return "audioMime must be an audio/* type";
  if (b.speechText !== undefined && (typeof b.speechText !== "string" || b.speechText.length > MAX_SPEECH_CHARS))
    return `speechText must be a string up to ${MAX_SPEECH_CHARS} characters`;
  if (b.outputLanguage !== "en") return "outputLanguage must be en";
  if (b.pointing !== undefined && typeof b.pointing !== "boolean") return "pointing must be a boolean";
  const p = b.point as { x?: unknown; y?: unknown } | undefined;
  const inUnit = (v: unknown) => typeof v === "number" && v >= 0 && v <= 1;
  if (p !== undefined && !(typeof p === "object" && p && inUnit(p.x) && inUnit(p.y))) return "point must be { x, y } in 0..1";
  const localTime = typeof b.localTime === "string" && b.localTime.length <= 64 ? b.localTime : new Date().toISOString();
  return {
    image: b.image as string | undefined, // optional: audio-only tests (D-022)
    pointing: b.pointing === true,
    // With `point` the image has a red marker; pointing without it means "find the finger".
    ...(p && { point: { x: p.x as number, y: p.y as number } }),
    audio: audio as string,
    audioMime,
    speechText: (b.speechText as string | undefined)?.trim() || undefined,
    outputLanguage: b.outputLanguage,
    localTime,
    conversation: conversationOf(b.conversation),
  };
}

const MAX_TURNS = 12;
/** Keeps only well-formed turns, trimmed, at most MAX_TURNS (newest). */
function conversationOf(v: unknown): InterpretRequest["conversation"] {
  if (!Array.isArray(v)) return undefined;
  const turns = v
    .filter((t) => (t?.who === "partner" || t?.who === "wearer") && typeof t.text === "string" && t.text.trim())
    .map((t) => ({ who: t.who as "partner" | "wearer", text: (t.text as string).trim().slice(0, 300) }));
  return turns.length ? turns.slice(-MAX_TURNS) : undefined;
}

export async function POST(request: Request) {
  const req = await readBody(request, validate);
  if (req instanceof Response) return req;
  try {
    return Response.json(await interpret(req));
  } catch (e) {
    const msg = (e as Error)?.message;
    return Response.json({ error: SYSTEM_ERRORS.includes(msg as never) ? msg : INTERPRET_FAILED }, { status: 502 });
  }
}
