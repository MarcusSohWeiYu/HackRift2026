// Server only. One interpret path for POST /api/interpret (eval harness) and the live pipeline.
import { config } from "@/config";
import { getStore } from "@/lib/store/Store";
import type { InterpretRequest, InterpretResult } from "@/lib/types";
import { interpretWithGemini } from "./gemini";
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
    const context = buildContext({ ...req, profile, history, hasAudio: !!req.audio, hasImage: !!req.image });
    const result = await interpretWithGemini({ ...req, apiKey, context }, onPartial);
    return { ...result, source: "gemini", latencyMs: Date.now() - started };
  } catch (e) {
    console.error("interpret: Gemini failed:", e instanceof Error ? e.message : String(e));
    throw new Error(INTERPRET_FAILED);
  }
}
