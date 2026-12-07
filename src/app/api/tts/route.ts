import type { NextRequest } from "next/server";
import { getState } from "@/lib/server/hub";
import { getAudio } from "@/lib/server/tts";

// GET /api/tts?run=&i= — pre-generated cloud-voice audio. Waits up to ~3 s for audio still
// being generated; 404 otherwise, so the dashboard falls back to the browser voice.
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const run = Number(q.get("run"));
  const index = Number(q.get("i"));
  if (!Number.isInteger(run) || !Number.isInteger(index) || index < 0 || index > 2)
    return Response.json({ error: "run and i (0..2) must be integers" }, { status: 400 });

  const audio = await getAudio(run, index, getState().language);
  if (!audio) return Response.json({ error: "No audio" }, { status: 404 });
  return new Response(audio.data, { headers: { "content-type": audio.mime, "cache-control": "no-store" } });
}
