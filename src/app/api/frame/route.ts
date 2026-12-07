import { sawGlasses, setPreview } from "@/lib/server/hub";
import { startCapture } from "@/lib/server/session";
import { readBody, validateFrame } from "@/lib/server/validate";

// POST /api/frame — glasses → server (FrameUpload). Preview: relayed to the dashboard, state untouched.
// Capture: starts a new run; interpretation continues in the background and streams over /api/stream.
export async function POST(request: Request) {
  const frame = await readBody(request, validateFrame);
  if (frame instanceof Response) return frame;
  // Only glasses send `device`; a dashboard-mic capture must not show up as connected glasses.
  if (frame.device || frame.kind === "preview") sawGlasses(frame.device);

  if (frame.kind === "preview") {
    const { image, pointing, point, motion } = frame;
    setPreview({ image: image!, pointing, point, motion, t: Date.now() }); // validateFrame requires it for previews
    return new Response(null, { status: 204 });
  }

  const run = startCapture(frame);
  if (run === null) return Response.json({ error: "Busy: still analysing or speaking" }, { status: 409 });
  return Response.json({ run }, { status: 202 });
}
