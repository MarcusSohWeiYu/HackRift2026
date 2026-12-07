import { config } from "@/config";
import type { HistoryEntry, InterpretRequest, InterpretResult, Profile } from "@/lib/types";

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok || !body || "error" in body) {
    throw new Error(body?.error ? String(body.error) : `Server error ${res.status}`);
  }
  return body as T;
}

export async function interpret(req: InterpretRequest, signal?: AbortSignal): Promise<InterpretResult> {
  try {
    const res = await fetch("/api/interpret", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
      signal: AbortSignal.any([AbortSignal.timeout(config.interpret.timeoutMs + 2000), ...(signal ? [signal] : [])]),
    });
    return await json<InterpretResult>(res);
  } catch (e) {
    if (e instanceof DOMException && e.name === "TimeoutError") throw new Error("The AI took too long.");
    throw e;
  }
}

export async function postHistory(entry: Omit<HistoryEntry, "createdAt">): Promise<void> {
  const res = await fetch("/api/history", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(entry),
  });
  await json<unknown>(res);
}

export async function getProfile(): Promise<Profile> {
  return json<Profile>(await fetch("/api/profile"));
}

/** Local time as ISO 8601 with the UTC offset, e.g. 2026-12-09T15:10:00+08:00. */
export function localIsoTime(d = new Date()): string {
  const pad = (n: number) => String(Math.trunc(Math.abs(n))).padStart(2, "0");
  const off = -d.getTimezoneOffset();
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${off >= 0 ? "+" : "-"}${pad(off / 60)}:${pad(off % 60)}`
  );
}
