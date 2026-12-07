import type { NextRequest } from "next/server";
import { getState } from "@/lib/server/hub";
import { getAudio } from "@/lib/server/tts";

// GET /api/tts?run=&i=&lang= — pre-generated patient's-voice mp3. Waits up to ~3 s for audio still
// being generated; 404 otherwise, so the dashboard falls back to speechSynthesis.
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const run = Number(q.get("run"));
  const index = Number(q.get("i"));
  const lang = q.get("lang") === "zh" || q.get("lang") === "en" ? (q.get("lang") as "en" | "zh") : getState().language;
  if (!Number.isInteger(run) || !Number.isInteger(index) || index < 0 || index > 2)
    return Response.json({ error: "run and i (0..2) must be integers" }, { status: 400 });

  const audio = await getAudio(run, index, lang);
  if (!audio) return Response.json({ error: "No audio" }, { status: 404 });
  return new Response(audio, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
}
