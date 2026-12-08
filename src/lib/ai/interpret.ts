// Server only. One interpret path for POST /api/interpret (eval harness) and the live pipeline.
import { config } from "@/config";
import { getStore } from "@/lib/store/Store";
import type { InterpretRequest, InterpretResult } from "@/lib/types";
import { interpretWithGemini, transcribeAudio } from "./gemini";
import { mockInterpret } from "./mock";
import { buildContext } from "./prompt";

export const INTERPRET_FAILED = "Sorry, try again.";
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

/** "Partner: Hot or cold? / Wearer: co co" -> "Hot or cold?" */
export function partnerLine(heard: string): string {
  return /partner:\s*(.+?)\s*(?:\/\s*)?(?:wearer:|$)/i.exec(heard)?.[1]?.trim() ?? "";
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

/** Throws Error(INTERPRET_FAILED) when Gemini fails twice. Never logs the key or payloads. */
export async function interpret(
  req: InterpretRequest,
  onPartial?: (partial: Partial<InterpretResult>) => void,
): Promise<InterpretResult> {
  const started = Date.now();
  const store = getStore();
  const [profile, history] = await Promise.all([store.getProfile(), store.getHistory(config.interpret.historyLimit)]);
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    const result = mockInterpret({ speechText: req.speechText, pointing: req.pointing, profile });
    if (onPartial) await streamMock(result, onPartial);
    return { ...result, latencyMs: Date.now() - started };
  }
  try {
    const raw = req.audio ? await transcribeAudio({ apiKey, audio: req.audio, audioMime: req.audioMime }) : undefined;
    const silent = !!req.audio && !req.speechText && isSilence(raw ?? "");
    const heard = silent ? undefined : raw || undefined;
    // Nothing said and nothing pointed at: say so instead of inventing a sentence.
    if (silent && !req.pointing) return notHeard(started);
    if (heard) onPartial?.({ transcript_guess: heard });
    const context = buildContext({ ...req, heard, profile, history, hasAudio: !!req.audio && !silent, hasImage: !!req.image });
    const result = await interpretWithGemini({ ...req, apiKey, context }, (p) => onPartial?.(heard ? { ...p, transcript_guess: heard } : p));
    const seen = !!req.point || result.finger_seen === true; // a drawn marker always counts as pointing
    if (silent && !seen) return notHeard(started);
    // Small models still name "this" from whatever is in view. With no finger seen, the plain reading goes first.
    if (heard && !seen) keepHeardFirst(result, heard);
    // Panel ② shows what was literally heard, never the interpreted version.
    return { ...result, ...(heard && { transcript_guess: heard }), source: "gemini", latencyMs: Date.now() - started };
  } catch (e) {
    console.error("interpret: Gemini failed:", e instanceof Error ? e.message : String(e));
    throw new Error(INTERPRET_FAILED);
  }
}
