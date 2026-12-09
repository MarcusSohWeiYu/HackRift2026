"use client";

import { useEffect, useState } from "react";
import { config } from "@/config";
import type { CaptureView, SessionState, StreamEvents } from "@/lib/types";

export type Preview = StreamEvents["preview"];
export type TracePoint = { x: number; y: number };
export type StreamStatus = "connecting" | "open" | "reconnecting";

export const EMPTY_SESSION: SessionState = {
  phase: "idle",
  run: 0,
  language: "en",
  glasses: { connected: false },
  result: null,
  index: 0,
  attempts: 0,
  verdict: null,
  exhausted: false,
  tts: [],
  spoken: null,
  error: null,
};

/** Retry delay when the server closed the stream for good (EventSource only retries on network errors). */
const REOPEN_MS = 2000;

/** Live session from GET /api/stream. The server owns all pipeline state; this only mirrors it. */
export function useSession(role: "dashboard" | "companion" = "dashboard") {
  const [status, setStatus] = useState<StreamStatus>("connecting");
  const [state, setState] = useState<SessionState>(EMPTY_SESSION);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [capture, setCapture] = useState<CaptureView | null>(null);
  /** Integrated head angle over the last windowMs, oldest first (for the little motion line). */
  const [trace, setTrace] = useState<TracePoint[]>([]);

  useEffect(() => {
    let es: EventSource | null = null;
    let reopen: ReturnType<typeof setTimeout> | undefined;
    let pos = { x: 0, y: 0, t: 0 };
    let points: (TracePoint & { t: number })[] = [];

    const open = () => {
      const s = new EventSource(`/api/stream?role=${role}`);
      es = s;
      const on = <K extends keyof StreamEvents>(name: K, fn: (data: StreamEvents[K]) => void) =>
        s.addEventListener(name, (e) => {
          try {
            fn(JSON.parse((e as MessageEvent<string>).data));
          } catch {
            // A malformed event shouldn't take the dashboard down.
          }
        });

      s.onopen = () => setStatus("open");
      s.onerror = () => {
        setStatus("reconnecting");
        if (s.readyState === EventSource.CLOSED) reopen = setTimeout(open, REOPEN_MS);
      };
      on("state", setState);
      on("capture", setCapture);
      on("preview", (p) => {
        setPreview(p);
        const m = p.motion;
        if (!m) return;
        const dt = pos.t ? Math.min(Math.max((p.t - pos.t) / 1000, 0), 0.5) : 0;
        pos = { x: pos.x + m.dx * dt, y: pos.y + m.dy * dt, t: p.t };
        points = [...points, pos].filter((q) => q.t > p.t - config.imu.windowMs);
        setTrace(points.map(({ x, y }) => ({ x, y })));
      });
    };

    open();
    return () => {
      clearTimeout(reopen);
      es?.close();
    };
  }, [role]);

  const glassesOn = status === "open" && state.glasses.connected;
  return {
    /** The SSE stream to the server is open. */
    connected: status === "open",
    status,
    state,
    preview: glassesOn ? preview : null,
    capture,
    trace: glassesOn ? trace : [],
  };
}
