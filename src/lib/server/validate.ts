// Trust-boundary checks shared by the API routes.
import type { ConfirmBody, ControlBody, FrameUpload, GlassesInfo, Motion, Patient, PatientsBody } from "@/lib/types";

export const MAX_IMAGE_CHARS = 4_000_000; // ~3 MB decoded
export const MAX_AUDIO_CHARS = 2_800_000; // ~2 MB decoded
export const MAX_SPEECH_CHARS = 500;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const DIRECTIONS = ["up", "down", "left", "right", "still"];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export const isBase64 = (v: unknown, maxChars: number): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= maxChars && BASE64.test(v);

/** "audio/webm;codecs=opus" → "audio/webm", or null if not an audio type. */
export function audioMimeOf(v: unknown): string | null {
  const mime = typeof v === "string" ? v.split(";")[0].trim() : "";
  return /^audio\/[\w.+-]+$/.test(mime) ? mime : null;
}

/** Parses the JSON body; a validator returns the value or an error message. */
export async function readBody<T>(request: Request, validate: (b: unknown) => T | string): Promise<T | Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be valid JSON" }, { status: 400 });
  }
  const v = validate(body);
  return typeof v === "string" ? Response.json({ error: v }, { status: 400 }) : v;
}

function point(v: unknown) {
  return isObj(v) && isNum(v.x) && isNum(v.y) && v.x >= 0 && v.x <= 1 && v.y >= 0 && v.y <= 1 ? { x: v.x, y: v.y } : null;
}

function motion(v: unknown): Motion | null {
  return isObj(v) && isNum(v.dx) && isNum(v.dy) && DIRECTIONS.includes(v.direction as string)
    ? { dx: v.dx, dy: v.dy, direction: v.direction as Motion["direction"] }
    : null;
}

function device(v: unknown): GlassesInfo | null {
  const short = (s: unknown) => typeof s === "string" && s.length > 0 && s.length <= 100;
  return isObj(v) && short(v.id) && short(v.name) && typeof v.simulated === "boolean"
    ? { id: v.id as string, name: v.name as string, simulated: v.simulated }
    : null;
}

export function validateFrame(b: unknown): FrameUpload | string {
  if (!isObj(b)) return "Body must be a JSON object";
  if (b.kind !== "preview" && b.kind !== "capture") return "kind must be preview or capture";
  // A capture may come without a picture (dashboard mic, no glasses); a preview is only a picture.
  if ((b.kind === "preview" || b.image !== undefined) && !isBase64(b.image, MAX_IMAGE_CHARS))
    return "image must be a base64 JPEG string up to ~3 MB";
  if (typeof b.pointing !== "boolean") return "pointing must be a boolean";
  if (b.point !== undefined && !point(b.point)) return "point must be { x, y } in 0..1";
  if (b.motion !== undefined && !motion(b.motion)) return "motion must be { dx, dy, direction }";
  if (b.device !== undefined && !device(b.device)) return "device must be { id, name, simulated }";
  const frame: FrameUpload = {
    kind: b.kind,
    image: b.image as string | undefined,
    pointing: b.pointing,
    point: point(b.point) ?? undefined,
    motion: motion(b.motion) ?? undefined,
    device: device(b.device) ?? undefined,
  };
  if (b.kind === "preview") return frame;

  if (b.audio !== undefined && b.audio !== "") {
    if (!isBase64(b.audio, MAX_AUDIO_CHARS)) return "audio must be a base64 string up to ~2 MB";
    const mime = audioMimeOf(b.audioMime);
    if (!mime) return "audioMime must be an audio/* type";
    [frame.audio, frame.audioMime] = [b.audio, mime];
  }
  if (b.speechText !== undefined && (typeof b.speechText !== "string" || b.speechText.length > MAX_SPEECH_CHARS))
    return `speechText must be a string up to ${MAX_SPEECH_CHARS} characters`;
  frame.speechText = (b.speechText as string | undefined)?.trim() || undefined;
  return frame;
}

export function validateConfirm(b: unknown): ConfirmBody | string {
  if (!isObj(b) || (b.gesture !== "nod" && b.gesture !== "shake")) return "gesture must be nod or shake";
  if (b.source !== "glasses" && b.source !== "dashboard") return "source must be glasses or dashboard";
  return { gesture: b.gesture, source: b.source };
}

export function validateControl(b: unknown): ControlBody | string {
  if (!isObj(b)) return "Body must be a JSON object";
  switch (b.action) {
    case "capture-request": {
      if (b.audio === undefined || b.audio === "") return { action: b.action };
      if (!isBase64(b.audio, MAX_AUDIO_CHARS)) return "audio must be a base64 string up to ~2 MB";
      const mime = audioMimeOf(b.audioMime);
      return mime ? { action: b.action, audio: b.audio, audioMime: mime } : "audioMime must be an audio/* type";
    }
    case "context": {
      if (!isBase64(b.audio, MAX_AUDIO_CHARS)) return "audio must be a base64 string up to ~2 MB";
      const mime = audioMimeOf(b.audioMime);
      return mime ? { action: b.action, audio: b.audio, audioMime: mime } : "audioMime must be an audio/* type";
    }
    case "retry":
    case "reset":
    case "spoken":
    case "dismiss":
      return { action: b.action };
    case "auto-speak":
      return typeof b.on === "boolean" ? { action: "auto-speak", on: b.on } : "on must be true or false";
    case "camera":
      return typeof b.on === "boolean" ? { action: "camera", on: b.on } : "on must be true or false";
    case "voice":
      return typeof b.voice === "string" && b.voice.length <= 40 ? { action: "voice", voice: b.voice } : "voice must be a voice name";
    case "browse":
      return b.delta === 1 || b.delta === -1 ? { action: "browse", delta: b.delta } : "delta must be 1 or -1";
    default:
      return "action must be capture-request, retry, reset, spoken, browse, dismiss, voice, auto-speak, camera or context";
  }
}

const text = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const ID = /^[a-z0-9-]{1,40}$/;

/** The helper page's writes. Only the fields a helper edits are checked; language stays English (D-020). */
export function validatePatients(b: unknown): PatientsBody | string {
  if (!isObj(b)) return "Body must be a JSON object";
  if (b.action === "use") return typeof b.id === "string" && ID.test(b.id) ? { action: "use", id: b.id } : "id must be a patient id";
  if (b.action !== "save" || !isObj(b.patient)) return "action must be save (with patient) or use (with id)";
  const p = b.patient;
  if (typeof p.id !== "string" || !ID.test(p.id)) return "patient.id must be lowercase letters, digits or -";
  if (!text(p.name, 60) || !p.name.trim()) return "patient.name must be 1-60 characters";
  if (!text(p.notes, 1000)) return "patient.notes must be up to 1000 characters";
  const list = (v: unknown) => Array.isArray(v) && v.length <= 50 && v.every((x) => text(x, 200));
  if (!list(p.commonNeeds) || !list(p.usualOrders)) return "commonNeeds and usualOrders must be lists of short strings";
  const subs = p.knownSubstitutions;
  if (!isObj(subs) || Object.keys(subs).length > 200 || !Object.entries(subs).every(([k, v]) => k.length <= 200 && text(v, 200)))
    return "knownSubstitutions must be { heard: meant } with short strings";
  const patient: Patient = {
    id: p.id,
    name: p.name.trim(),
    outputLanguage: "en",
    inputLanguages: ["en"],
    usualOrders: p.usualOrders as string[],
    commonNeeds: p.commonNeeds as string[],
    knownSubstitutions: subs as Record<string, string>,
    notes: p.notes,
  };
  return { action: "save", patient };
}
