import { toast } from "sonner";
import type { ConfirmBody, ControlBody, FrameUpload, Gesture, Profile } from "@/lib/types";

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok || !body || "error" in body) {
    throw new Error(body?.error ? String(body.error) : `Server error ${res.status}`);
  }
  return body as T;
}

export async function getProfile(): Promise<Profile> {
  return json<Profile>(await fetch("/api/profile"));
}

/** Fire-and-forget POST; the result arrives on the SSE stream. Failures show a toast. */
function post(url: string, body: unknown): void {
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    .then(async (res) => {
      if (res.ok) return;
      const b = await res.json().catch(() => null);
      throw new Error(b?.error ? String(b.error) : `Server error ${res.status}`);
    })
    .catch((e: Error) => toast.error(`Couldn't reach Voca: ${e.message}`));
}

export const control = (body: ControlBody) => post("/api/control", body);

export const confirm = (gesture: Gesture) => post("/api/confirm", { gesture, source: "dashboard" } satisfies ConfirmBody);

/** Dashboard-mic capture (no glasses connected). */
export const sendFrame = (body: FrameUpload) => post("/api/frame", body);
