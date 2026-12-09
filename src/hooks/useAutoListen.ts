"use client";

import { useEffect, useRef, useState } from "react";
import type { Recording } from "./useMicRecorder";

/** Voice-activated recording (D-034): no button. Starts when someone speaks, ends after a pause. */
const START_RMS = 0.025; // speech level that starts a clip
const STOP_RMS = 0.015; // below this counts as quiet (lower than START so a soft word doesn't cut it)
const QUIET_MS = 1300; // pause that ends a clip; aphasic speech has long gaps, so not too short
const MIN_MS = 500; // shorter bursts (a cough, a clink) are dropped
const MAX_MS = 12_000; // a partner question + the reply fit in this
/** With a set voice level, a clip that peaks below this share of the wearer's level is someone else (farther from the mic). */
const LEVEL_SHARE = 0.7;
const CALIBRATE_MS = 4000;
const MIMES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

export type AutoStatus = "off" | "starting" | "waiting" | "hearing" | "paused" | "denied" | "unavailable";

/**
 * Hears everyone, so the other person's words reach Voca as conversation context.
 * `wearerLevel` (from calibrate(), kept by the caller) marks quieter, farther clips as someone else (`wearer` false).
 * `active` false pauses it (while Voca speaks, so it never records its own voice).
 * Each finished clip arrives through onClip. The mic stays open between clips.
 */
export function useAutoListen(enabled: boolean, active: boolean, onClip: (r: Recording, wearer: boolean) => void, wearerLevel?: number) {
  const [status, setStatus] = useState<AutoStatus>("off");
  const activeRef = useRef(active);
  const clipRef = useRef(onClip);
  const wearerRef = useRef(0);
  /** Speech-level samples while calibrating; null otherwise. */
  const calRef = useRef<number[] | null>(null);
  useEffect(() => {
    activeRef.current = active;
    clipRef.current = onClip;
    wearerRef.current = wearerLevel ? wearerLevel * LEVEL_SHARE : 0;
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
        // Auto gain off: it boosts far voices up to the wearer's loudness, which defeats the voice level.
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } });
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
      let peak = 0;

      const finish = (keep: boolean) => {
        const r = rec;
        rec = null;
        if (!r || r.state === "inactive") return;
        const ms = performance.now() - startedAt;
        const wearer = peak >= wearerRef.current;
        r.onstop = () => {
          if (!keep || ms < MIN_MS || !chunks.length) return;
          const blob = new Blob(chunks, { type: r.mimeType });
          const reader = new FileReader();
          reader.onload = () => {
            const url = reader.result as string;
            clipRef.current({ audio: url.slice(url.indexOf(",") + 1), mime: r.mimeType.split(";")[0] || "audio/webm", url: "", ms }, wearer);
          };
          reader.readAsDataURL(blob);
        };
        r.stop();
      };

      const tick = () => {
        analyser.getFloatTimeDomainData(buf);
        const rms = Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length);
        const now = performance.now();
        if (calRef.current) {
          if (rms > STOP_RMS) calRef.current.push(rms); // the wearer's calibration sentence is never sent
          if (rec) finish(false);
          setStatus("paused");
        } else if (!activeRef.current) {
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
            peak = rms;
            setStatus("hearing");
          }
        } else {
          if (rms > STOP_RMS) lastLoud = now;
          peak = Math.max(peak, rms);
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

  /** Listens for CALIBRATE_MS while the wearer says a sentence; their typical speech level, or null if too little was heard. */
  const calibrate = () =>
    new Promise<number | null>((resolve) => {
      calRef.current = [];
      setTimeout(() => {
        const heard = (calRef.current ?? []).sort((a, b) => a - b);
        calRef.current = null;
        resolve(heard.length > 20 ? heard[heard.length >> 1] : null); // > ~⅓ s of speech at 60 fps
      }, CALIBRATE_MS);
    });

  return { status, calibrate };
}
