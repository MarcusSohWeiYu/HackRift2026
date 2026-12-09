import { pushGrayFrames, type GrayFrame } from "@/lib/server/headMotion";
import { readBody } from "@/lib/server/validate";

// POST /api/motion — camera-only glasses → server (D-052): { w, h, frames: [{ t, gray }] }, each `gray`
// is w×h bytes of brightness (base64), t the device clock in ms. The server spots nods and shakes.
const MAX_W = 160;
const MAX_H = 120;
const MAX_FRAMES = 40;

function validate(b: unknown): { w: number; h: number; frames: GrayFrame[] } | string {
  const o = b as { w?: unknown; h?: unknown; frames?: unknown };
  const { w, h, frames } = o ?? {};
  if (!Number.isInteger(w) || !Number.isInteger(h) || (w as number) < 32 || (h as number) < 24 || (w as number) > MAX_W || (h as number) > MAX_H)
    return `w, h must be whole numbers up to ${MAX_W}×${MAX_H}`;
  if (!Array.isArray(frames) || frames.length > MAX_FRAMES) return `frames must be a list of up to ${MAX_FRAMES}`;
  const out: GrayFrame[] = [];
  for (const f of frames as { t?: unknown; gray?: unknown }[]) {
    if (typeof f?.t !== "number" || !Number.isFinite(f.t) || typeof f.gray !== "string") return "each frame needs t (ms) and gray (base64)";
    const gray = Buffer.from(f.gray, "base64");
    if (gray.length !== (w as number) * (h as number)) return "gray must be exactly w×h bytes";
    out.push({ t: f.t, gray: new Uint8Array(gray) });
  }
  return { w: w as number, h: h as number, frames: out };
}

export async function POST(request: Request) {
  const body = await readBody(request, validate);
  if (body instanceof Response) return body;
  return Response.json({ gesture: await pushGrayFrames(body.frames, body.w, body.h) });
}
