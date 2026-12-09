import { connection, type NextRequest } from "next/server";
import { subscribe } from "@/lib/server/hub";

const PING_MS = 15_000;

// GET /api/stream?role=glasses|dashboard|companion — Server-Sent Events (D-014). The companion gets
// only `state`; the others get every event. connection() keeps it out of prerendering (Cache Components is on).
export async function GET(request: NextRequest) {
  await connection();
  const asked = request.nextUrl.searchParams.get("role");
  const role = asked === "glasses" || asked === "companion" ? asked : "dashboard";
  const encoder = new TextEncoder();
  let close = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          close(); // stream already closed
        }
      };
      send("retry: 1000\n\n"); // reconnect fast if the server restarts
      const unsubscribe = subscribe(send, role);
      const ping = setInterval(() => send(": ping\n\n"), PING_MS);
      close = () => {
        clearInterval(ping);
        unsubscribe();
        try {
          controller.close();
        } catch {}
      };
      request.signal.addEventListener("abort", close, { once: true });
    },
    cancel() {
      close();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      // no-transform stops the compression layer from buffering events.
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
