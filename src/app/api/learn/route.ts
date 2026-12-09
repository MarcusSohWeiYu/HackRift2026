import type { NextRequest } from "next/server";
import { clipAudio, deleteQueue, resetNights, runNight, setOptIn, status } from "@/lib/server/learn";

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("clip");
  if (!id) return Response.json(await status());
  const clip = await clipAudio(id);
  return clip ? new Response(new Uint8Array(clip.bytes), { headers: { "Content-Type": clip.mime } }) : new Response(null, { status: 404 });
}

/** { action: "run" } starts a night now; "opt-in" { on }; "delete" empties the queue; "reset" clears the nights. */
export async function POST(request: Request) {
  const b = (await request.json().catch(() => null)) as { action?: unknown; on?: unknown } | null;
  switch (b?.action) {
    case "run":
      void runNight();
      return new Response(null, { status: 202 });
    case "opt-in":
      if (typeof b.on !== "boolean") break;
      await setOptIn(b.on);
      return new Response(null, { status: 204 });
    case "delete":
      await deleteQueue();
      return new Response(null, { status: 204 });
    case "reset":
      await resetNights();
      return new Response(null, { status: 204 });
  }
  return Response.json({ error: 'Expected { action: "run" | "opt-in" (with on) | "delete" | "reset" }' }, { status: 400 });
}
