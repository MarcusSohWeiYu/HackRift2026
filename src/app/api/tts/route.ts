import type { NextRequest } from "next/server";
import { VOICE_SAMPLE, VOICES } from "@/config";
import { getState } from "@/lib/server/hub";
import { mark } from "@/lib/server/timing";
import { getAudio, streamAudio } from "@/lib/server/tts";

// GET /api/tts?run=&i= — cloud-voice audio for candidate i of the run once the wearer said Yes (made ahead while the card shows).
// GET /api/tts?sample=<voice> — a short sample of that voice, for the companion's voice picker.
// Waits up to ~12 s for audio still being generated (and retries a failed one); 404 when there is no voice.
// &stream=1 — raw 16-bit PCM (24 kHz mono) as Gemini makes it, so the phone starts speaking at the first chunk.
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const s = getState();
  const sample = q.get("sample");
  const stream = q.get("stream") === "1";
  let audio;
  if (sample !== null) {
    if (!VOICES.some((v) => v.name === sample)) return Response.json({ error: "unknown voice" }, { status: 400 });
    const live = stream && streamAudio(s.run, VOICE_SAMPLE, s.language, sample);
    if (live) return pcmResponse(live);
    audio = await getAudio(s.run, VOICE_SAMPLE, s.language, sample);
  } else {
    const run = Number(q.get("run"));
    const index = Number(q.get("i"));
    if (!Number.isInteger(run) || !Number.isInteger(index) || index < 0 || index > 2)
      return Response.json({ error: "run and i (0..2) must be integers" }, { status: 400 });
    // Only the sentence the wearer said Yes to is served, never text from the URL or an unconfirmed guess.
    const text = s.run === run ? s.result?.candidates?.[index]?.text : undefined;
    // (Still "yes" while speaking, then idle in the same run once a phone has played it.)
    if (!text || s.spoken?.text !== text || !(s.verdict === "yes" || s.phase === "idle")) return Response.json({ error: "Not confirmed" }, { status: 403 });
    const live = stream && streamAudio(run, text, s.language);
    if (live) {
      mark(run, "audioServed");
      return pcmResponse(live);
    }
    audio = await getAudio(run, text, s.language);
    if (audio) mark(run, "audioServed");
  }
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

const pcmResponse = (body: ReadableStream<Uint8Array>) =>
  new Response(body, { headers: { "content-type": "audio/l16; rate=24000; channels=1", "cache-control": "no-store" } });
