"use client";

import { useEffect, useRef, useState } from "react";
import type { Recording } from "./useMicRecorder";

/** Voice-activated recording (D-034): no button. Starts when someone speaks, ends after a pause. */
const START_RMS = 0.025; // speech level that starts a clip
const STOP_RMS = 0.015; // below this counts as quiet (lower than START so a soft word doesn't cut it)
const QUIET_MS = 1300; // pause that ends a clip; aphasic speech has long gaps, so not too short
const MIN_MS = 500; // shorter bursts (a cough, a clink) are dropped
const MAX_MS = 12_000; // a partner question + the reply fit in this
const MIMES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

export type AutoStatus = "off" | "starting" | "waiting" | "hearing" | "paused" | "denied" | "unavailable";

/**
 * `active` false pauses it (while Voca thinks or speaks, so it never records its own voice).
 * Each finished clip arrives through onClip. The mic stays open between clips.
 */
export function useAutoListen(enabled: boolean, active: boolean, onClip: (r: Recording) => void) {
  const [status, setStatus] = useState<AutoStatus>("off");
  const [level, setLevel] = useState(0);
  const activeRef = useRef(active);
  const clipRef = useRef(onClip);
  useEffect(() => {
    activeRef.current = active;
    clipRef.current = onClip;
  });

  useEffect(() => {
    if (!enabled) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      queueMicrotask(() => setStatus("unavailable"));
      return;
    }
    let stopped = false;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let raf = 0;
    queueMicrotask(() => setStatus("starting"));

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch (e) {
        if (!stopped) setStatus((e as DOMException).name === "NotAllowedError" ? "denied" : "unavailable");
        return;
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      const mimeType = MIMES.find((m) => MediaRecorder.isTypeSupported(m));

      let rec: MediaRecorder | null = null;
      let chunks: Blob[] = [];
      let startedAt = 0;
      let lastLoud = 0;

      const finish = (keep: boolean) => {
        const r = rec;
        rec = null;
        if (!r || r.state === "inactive") return;
        const ms = performance.now() - startedAt;
        r.onstop = () => {
          if (!keep || ms < MIN_MS || !chunks.length) return;
          const blob = new Blob(chunks, { type: r.mimeType });
          const reader = new FileReader();
          reader.onload = () => {
            const url = reader.result as string;
            clipRef.current({ audio: url.slice(url.indexOf(",") + 1), mime: r.mimeType.split(";")[0] || "audio/webm", url: "", ms });
          };
          reader.readAsDataURL(blob);
        };
        r.stop();
      };

      const tick = () => {
        analyser.getFloatTimeDomainData(buf);
        const rms = Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length);
        const now = performance.now();
        setLevel(Math.min(100, Math.sqrt(rms) * 220));
        if (!activeRef.current) {
          if (rec) finish(false); // Voca started thinking or speaking: drop a half clip
          setStatus("paused");
        } else if (!rec) {
          setStatus("waiting");
          if (rms > START_RMS) {
            chunks = [];
            rec = new MediaRecorder(stream!, mimeType ? { mimeType } : undefined);
            rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
            rec.start();
            startedAt = lastLoud = now;
            setStatus("hearing");
          }
        } else {
          if (rms > STOP_RMS) lastLoud = now;
          if (now - lastLoud > QUIET_MS || now - startedAt > MAX_MS) finish(true);
        }
        raf = requestAnimationFrame(tick);
      };
      tick();
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close();
      setStatus("off");
    };
  }, [enabled]);

  return { status, level };
}
