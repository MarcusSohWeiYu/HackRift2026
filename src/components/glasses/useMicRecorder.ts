"use client";

import { useEffect, useRef, useState } from "react";
import { config } from "@/config";

export type MicStatus = "idle" | "requesting" | "recording" | "denied" | "unavailable";
export type Recording = { audio: string; mime: string; url: string; ms: number };

const MIMES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
const MIN_MS = 250;

/** Hold-to-talk recorder: start() on press, stop() on release, auto-stops at config.maxRecordMs. */
export function useMicRecorder() {
  const [status, setStatus] = useState<MicStatus>("idle");
  const [level, setLevel] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [recording, setRecording] = useState<Recording | null>(null);
  const held = useRef(false);
  const stopRef = useRef<(() => void) | null>(null);

  const start = async () => {
    if (held.current || status === "requesting" || status === "recording") return;
    held.current = true;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setStatus("unavailable");
      return;
    }
    setStatus("requesting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      held.current = false;
      setStatus((e as DOMException).name === "NotAllowedError" ? "denied" : "unavailable");
      return;
    }
    // Released while the permission prompt was open: don't record a blip.
    if (!held.current) {
      stream.getTracks().forEach((t) => t.stop());
      setStatus("idle");
      return;
    }

    const mimeType = MIMES.find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      analyser.getFloatTimeDomainData(buf);
      const rms = Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length);
      setLevel(Math.min(100, Math.sqrt(rms) * 220));
      setElapsed(performance.now() - t0);
      raf = requestAnimationFrame(tick);
    };
    const timer = setTimeout(() => stopRef.current?.(), config.maxRecordMs);

    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
      setLevel(0);
      setStatus("idle");
      const ms = performance.now() - t0;
      if (ms < MIN_MS || !chunks.length) return;
      const blob = new Blob(chunks, { type: rec.mimeType });
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        setRecording((old) => {
          if (old) URL.revokeObjectURL(old.url);
          return {
            audio: dataUrl.slice(dataUrl.indexOf(",") + 1),
            mime: rec.mimeType.split(";")[0] || "audio/webm",
            url: URL.createObjectURL(blob),
            ms,
          };
        });
      };
      reader.readAsDataURL(blob);
    };
    stopRef.current = () => {
      stopRef.current = null;
      if (rec.state !== "inactive") rec.stop();
    };
    rec.start();
    setStatus("recording");
    setElapsed(0);
    tick();
  };

  const stop = () => {
    held.current = false;
    stopRef.current?.();
  };

  const clear = () =>
    setRecording((old) => {
      if (old) URL.revokeObjectURL(old.url);
      return null;
    });

  useEffect(() => () => stopRef.current?.(), []);

  return { status, level, elapsed, recording, start, stop, clear };
}
