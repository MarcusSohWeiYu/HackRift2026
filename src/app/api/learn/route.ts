import type { NextRequest } from "next/server";
import { clipAudio, deleteQueue, resetNights, runNight, setUser, status } from "@/lib/server/learn";

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("clip");
  if (!id) return Response.json(await status());
  const clip = await clipAudio(id);
  return clip ? new Response(new Uint8Array(clip.bytes), { headers: { "Content-Type": clip.mime } }) : new Response(null, { status: 404 });
}

/** "run" starts a night now; "user" { user, share?, choice? }; "delete" empties the queue; "reset" starts over. */
export async function POST(request: Request) {
  const b = (await request.json().catch(() => null)) as { action?: unknown; user?: unknown; share?: unknown; choice?: unknown } | null;
  switch (b?.action) {
    case "run":
      void runNight();
      return new Response(null, { status: 202 });
    case "user": {
      const share = typeof b.share === "boolean" ? b.share : undefined;
      const choice = typeof b.choice === "string" && b.choice.length <= 64 ? b.choice : undefined;
      if (typeof b.user !== "string" || (share === undefined && choice === undefined)) break;
      return (await setUser(b.user, { share, choice })) ? new Response(null, { status: 204 }) : Response.json({ error: "Unknown user or model" }, { status: 400 });
    }
    case "delete":
      await deleteQueue();
      return new Response(null, { status: 204 });
    case "reset":
      await resetNights();
      return new Response(null, { status: 204 });
  }
  return Response.json({ error: 'Expected { action: "run" | "user" (with user and share or choice) | "delete" | "reset" }' }, { status: 400 });
}
