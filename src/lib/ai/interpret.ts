// Server only. One interpret path for POST /api/interpret (eval harness) and the live pipeline.
import { config } from "@/config";
import { getStore } from "@/lib/store/Store";
import type { InterpretRequest, InterpretResult } from "@/lib/types";
import { allowGeminiCalls } from "./budget";
import { type Heard, interpretWithGemini, transcribeAudio } from "./gemini";
import { mockInterpret } from "./mock";
import { buildContext } from "./prompt";
import { transcribeWithVoca } from "./voca";

export const INTERPRET_FAILED = "Voca's AI didn't answer. Not your speech: try again.";
/** Failures on Voca's side, worded so the wearer knows it isn't their speech. */
export const SYSTEM_ERRORS = [
  INTERPRET_FAILED,
  "Voca's AI is out of credits or over its limit. Not your speech: tell your helper.",
  "Voca's AI key isn't working. Not your speech: tell your helper.",
  "Voca used up today's AI limit. Not your speech: tell your helper.",
] as const;

/** Which SYSTEM_ERRORS message fits a Gemini error (the SDK's ApiError carries the HTTP status). */
export function systemError(e: unknown): string {
  const status = (e as { status?: number })?.status;
  const msg = e instanceof Error ? e.message : String(e);
  if (status === 402 || status === 429 || /quota|billing|credit|prepa|RESOURCE_EXHAUSTED/i.test(msg)) return SYSTEM_ERRORS[1];
  if (status === 401 || status === 403 || /api key|PERMISSION_DENIED|UNAUTHENTICATED/i.test(msg)) return SYSTEM_ERRORS[2];
  return INTERPRET_FAILED;
}
const MOCK_STEP_MS = 150;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The mock answer in the order Gemini streams it, so the live-fill UI is demoable without a key. */
async function streamMock(result: InterpretResult, onPartial: (p: Partial<InterpretResult>) => void) {
  const { transcript_guess, detected_object, profile_hint, candidates } = result;
  const steps: Partial<InterpretResult>[] = [
    { transcript_guess },
    { transcript_guess, detected_object, profile_hint },
    ...candidates.map((_, i) => ({ transcript_guess, detected_object, profile_hint, candidates: candidates.slice(0, i + 1) })),
  ];
  for (const step of steps) {
    onPartial(step);
    await sleep(MOCK_STEP_MS);
  }
}

const norm = (t: string) => t.toLowerCase().replace(/\b(please|uh|um)\b|[^a-z ]/g, "").replace(/\s+/g, " ").trim();

/** Moves the candidate that matches the heard words to #1 (taking #1's confidence). Mutates. */
export function keepHeardFirst(result: InterpretResult, heard: string) {
  const i = result.candidates.findIndex((c) => norm(c.text) === norm(heard));
  if (i <= 0) return;
  const [c] = result.candidates.splice(i, 1);
  const top = result.candidates[0].confidence;
  result.candidates[0].confidence = c.confidence;
  result.candidates.unshift({ ...c, confidence: top });
}

/** A helper's fix for exactly these sounds goes first, whatever the model guessed (fuzzy matches are left to the prompt). Mutates. */
export function applyFix(result: InterpretResult, heard: string, fixes: Record<string, string>) {
  const meant = Object.entries(fixes).find(([k]) => norm(k) && norm(k) === norm(heard))?.[1];
  if (!meant) return;
  const same = result.candidates.find((c) => norm(c.text) === norm(meant));
  const rest = result.candidates.filter((c) => c !== same);
  const top = { text: meant, icon: same?.icon ?? "💬", confidence: Math.max(0.9, result.candidates[0]?.confidence ?? 0) };
  result.candidates = [top, ...rest].slice(0, 3);
  result.clear = false; // still checked with the wearer before speaking
}

/** "Partner: Hot or cold? / Wearer: co co" -> "Hot or cold?" */
export function partnerLine(heard: string): string {
  return /partner:\s*(.+?)\s*(?:\/\s*)?(?:wearer:|$)/i.exec(heard)?.[1]?.trim() ?? "";
}

/** Repeats ("10. 10.", "I I want") or trailing-off fragments are aphasic speech, never "clear". */
export function looksBroken(words: string) {
  const w = norm(words).split(" ").filter(Boolean);
  return !w.length || w.some((x, i) => i > 0 && x === w[i - 1]) || /\.\.\.|…/.test(words);
}

/** "what is this" -> "What is this?" (capital, end punctuation; words untouched). */
export function tidy(words: string) {
  const t = words.trim().replace(/\s+/g, " ");
  if (!t) return t;
  const q = /^(what|where|who|whom|why|when|how|which|can|could|do|does|did|is|are|am|will|would|shall|should|may)\b/i.test(t);
  return t[0].toUpperCase() + t.slice(1) + (/[.?!]$/.test(t) ? "" : q ? "?" : ".");
}

/** Candidate 1 becomes the wearer's own words, verbatim; the model's version moves down. Mutates. */
export function asSaid(result: InterpretResult, words: string) {
  const text = tidy(words);
  const rest = result.candidates.filter((c) => norm(c.text) !== norm(text));
  const icon = result.candidates[0]?.icon ?? "💬";
  result.candidates = [{ text, icon, confidence: Math.max(0.9, result.candidates[0]?.confidence ?? 0) }, ...rest].slice(0, 3);
}

/** Transcriber output that means "nobody spoke". */
export const isSilence = (t: string) =>
  !t.trim() || /^[\s<[(]*(noise|silence|inaudible|no speech|music|background noise|unintelligible)[\s>\])]*\.?$/i.test(t);

export const NOT_HEARD = "I didn't catch that. Point or speak again.";
const notHeard = (started: number): InterpretResult => ({
  transcript_guess: "",
  detected_object: "",
  profile_hint: "none",
  candidates: [],
  urgency: "none",
  reasoning_short: NOT_HEARD,
  source: "gemini",
  latencyMs: Date.now() - started,
});

/** Throws an Error whose message is one of SYSTEM_ERRORS when Gemini fails. Never logs the key or payloads. */
export async function interpret(
  req: InterpretRequest,
  onPartial?: (partial: Partial<InterpretResult>) => void,
  /** Step 1's literal hearing, as soon as it's known. */
  onHeard?: (heard: Heard) => void,
): Promise<InterpretResult> {
  const started = Date.now();
  const store = getStore();
  const profile = await store.getProfile();
  const history = await store.getHistory(config.interpret.historyLimit, profile.id);
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    const result = mockInterpret({ speechText: req.speechText, pointing: req.pointing, profile });
    applyFix(result, req.speechText ?? "", profile.knownSubstitutions);
    if (onPartial) await streamMock(result, onPartial);
    return { ...result, latencyMs: Date.now() - started };
  }
  // Step 1 on Voca's own model first (free, D-060); Gemini hears only if it's off or returns nothing.
  const voca = req.audio ? await transcribeWithVoca(req.audio, req.audioMime) : undefined;
  if (!allowGeminiCalls(req.audio && !voca ? 2 : 1)) throw new Error(SYSTEM_ERRORS[3]);
  const heardBy = req.audio ? (voca ? "voca" : "gemini") : undefined;
  try {
    const step1 = voca ?? (req.audio ? await transcribeAudio({ apiKey, audio: req.audio, audioMime: req.audioMime }) : undefined);
    const raw = step1?.text;
    const silent = !!req.audio && !req.speechText && isSilence(raw ?? "");
    const heard = silent ? undefined : raw || undefined;
    // Nothing said and nothing pointed at: say so instead of inventing a sentence.
    if (silent && !req.pointing) return notHeard(started);
    if (heard) onPartial?.({ transcript_guess: heard, heardBy });
    if (heard && step1) onHeard?.(step1);
    const alsoHeard = heard ? voca?.alternatives : undefined;
    const context = buildContext({ ...req, heard, alsoHeard, profile, history, hasAudio: !!req.audio && !silent, hasImage: !!req.image });
    const result = await interpretWithGemini({ ...req, apiKey, context }, (p) => onPartial?.(heard ? { ...p, transcript_guess: heard, heardBy } : p));
    const seen = !!req.point || result.finger_seen === true; // a drawn marker always counts as pointing
    if (silent && !seen) return notHeard(started);
    // Only the partner spoke: nothing for the wearer to say (their line is kept as conversation context).
    if (result.partner_said?.trim() && !result.wearer_said?.trim() && !seen) return { ...notHeard(started), partner_said: result.partner_said, reasoning_short: "" };
    // Clear speech is said exactly as heard (D-034); the model may not dress it up.
    // Spoken without asking only if it also SOUNDED fluent; a fluent-looking transcript of slurred
    // speech ("my back hurts" for "kne... hurt") must still be checked. Typed speech never auto-speaks.
    // Also not if the model itself rates another reading as likely ("See tomorrow." vs "See you tomorrow.").
    const torn = result.candidates.slice(1).some((c) => c.confidence >= 0.3);
    if (result.clear && (!step1?.fluent || torn || looksBroken(result.wearer_said ?? ""))) result.clear = false;
    if (result.clear) asSaid(result, result.wearer_said!);
    // Small models still name "this" from whatever is in view. With no finger seen, the plain reading goes first.
    else if (heard && !seen) keepHeardFirst(result, heard);
    applyFix(result, result.wearer_said || heard || "", profile.knownSubstitutions);
    // Panel ② shows what was literally heard, never the interpreted version.
    return { ...result, ...(heard && { transcript_guess: heard, heardBy }), source: "gemini", latencyMs: Date.now() - started };
  } catch (e) {
    console.error("interpret: Gemini failed:", e instanceof Error ? e.message : String(e));
    throw new Error(systemError(e));
  }
}
