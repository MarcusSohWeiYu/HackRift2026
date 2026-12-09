// Server only. Step 1 on Voca's own speech model (Whisper-medium fine-tuned on slurred speech),
// served on the laptop by scripts/asr_server.py (`npm run asr`, D-063) or the Colab notebook (D-060). Gemini hears instead when
// VOCA_ASR_URL is unset, the server is off or slow, or it returns nothing.
import { config } from "@/config";
import type { Heard } from "./gemini";

export type VocaHeard = Heard & { alternatives: string[] };

/** undefined = use Gemini's step 1. Never throws, never logs the audio. */
export async function transcribeWithVoca(
  audio: string,
  audioMime: string,
): Promise<VocaHeard | undefined> {
  const base = process.env.VOCA_ASR_URL?.trim().replace(/\/+$/, "");
  if (!base || !audio) return undefined;
  const model = process.env.VOCA_ASR_MODEL?.trim() || "r2_general";
  try {
    const res = await fetch(
      `${base}/transcribe?model_name=${encodeURIComponent(model)}`,
      {
        method: "POST",
        body: Buffer.from(audio, "base64"),
        // ngrok's free domains show a browser warning page unless this header is sent.
        headers: {
          "Content-Type": audioMime || "application/octet-stream",
          "ngrok-skip-browser-warning": "1",
        },
        signal: AbortSignal.timeout(config.voca.timeoutMs),
      },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const r = (await res.json()) as { text?: unknown; alternatives?: unknown };
    const text = typeof r.text === "string" ? r.text.trim().slice(0, 500) : "";
    if (!text) return undefined;
    const alternatives = Array.isArray(r.alternatives)
      ? r.alternatives
          .filter((a): a is string => typeof a === "string" && !!a.trim())
          .map((a) => a.trim().slice(0, 500))
          .slice(0, 2)
      : [];
    // The model was trained on slurred speech, so it can't tell fluent from slurred: always check with the wearer.
    return { text, fluent: false, alternatives };
  } catch (e) {
    console.warn(
      "voca asr: falling back to Gemini:",
      e instanceof Error ? e.message : String(e),
    );
    return undefined;
  }
}
