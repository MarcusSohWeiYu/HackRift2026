import type { NextRequest } from "next/server";
import { getState } from "@/lib/server/hub";
import { getAudio } from "@/lib/server/tts";

// GET /api/tts?run=&i= — pre-generated cloud-voice audio. Waits up to ~3 s for audio still
// being generated (and retries a failed one); 404 when there is no voice.
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const run = Number(q.get("run"));
  const index = Number(q.get("i"));
  if (!Number.isInteger(run) || !Number.isInteger(index) || index < 0 || index > 2)
    return Response.json({ error: "run and i (0..2) must be integers" }, { status: 400 });

  const audio = await getAudio(run, index, getState().language);
  if (!audio) return Response.json({ error: "No audio" }, { status: 404 });
  // iPhone Safari only plays media from servers that answer Range requests with 206.
  const size = audio.data.byteLength;
  const headers = { "content-type": audio.mime, "cache-control": "no-store", "accept-ranges": "bytes" };
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (!m) return new Response(audio.data, { headers: { ...headers, "content-length": String(size) } });
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start > end || start >= size) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  return new Response(audio.data.slice(start, end + 1), {
    status: 206,
    headers: { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
  });
}
