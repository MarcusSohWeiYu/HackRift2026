// Server only. Daily cap on Gemini calls (D-043), so a stuck mic, a loop or a long test run can't drain the prepaid credits.
import { config } from "@/config";

const g = globalThis as typeof globalThis & { __vocaGeminiCalls?: { day: string; n: number } };

/** Counts `n` calls toward today's cap; false (and nothing counted) once the cap is reached. */
export function allowGeminiCalls(n = 1): boolean {
  const cap = Number(process.env.GEMINI_DAILY_CALLS) || config.geminiDailyCalls;
  const day = new Date().toDateString();
  if (g.__vocaGeminiCalls?.day !== day) g.__vocaGeminiCalls = { day, n: 0 };
  const c = g.__vocaGeminiCalls;
  if (c.n + n > cap) {
    console.warn(`gemini: daily cap of ${cap} calls reached (GEMINI_DAILY_CALLS), skipping`);
    return false;
  }
  c.n += n;
  return true;
}
