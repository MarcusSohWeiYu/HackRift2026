"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { config } from "@/config";
import { createGestureDetector } from "@/lib/glasses/imuGesture";
import { openAppLink, type AppLink } from "@/lib/glasses/link";
import type { Capture } from "@/lib/state";
import type { Gesture, GlassesInfo, ImuSample, Motion, PipelineState } from "@/lib/types";

const PING_MS = 2000;
const STALE_MS = 3000;
/** Motion arrow averages the last ~200 ms of gyro. */
const MOTION_MS = 200;

export type TracePoint = { x: number; y: number };

type Options = {
  /** Wearer tapped the temple: a capture is on its way. */
  onTap?: () => void;
  onCapture?: (c: Capture) => void;
  onGesture?: (g: Gesture) => void;
  /** null = gestures off. A new value re-arms the detector (new candidate → debounce). */
  gestureArmKey: string | null;
};

const STILL: Motion = { dx: 0, dy: 0, direction: "still" };

/** Head direction from recent gyro. dx = yaw (deg/s, + right), dy = pitch (deg/s, + down). */
function toMotion(recent: ImuSample[]): Motion {
  if (!recent.length) return STILL;
  const dx = recent.reduce((a, s) => a + s.yaw, 0) / recent.length;
  const dy = (recent.reduce((a, s) => a + s.pitch, 0) / recent.length) * config.imu.pitchSign;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < config.imu.stillDps) return { dx, dy, direction: "still" };
  if (Math.abs(dy) >= Math.abs(dx)) return { dx, dy, direction: dy > 0 ? "down" : "up" };
  return { dx, dy, direction: dx > 0 ? "right" : "left" };
}

export function useGlasses({ onTap, onCapture, onGesture, gestureArmKey }: Options) {
  const link = useRef<AppLink | null>(null);
  const [lastSeen, setLastSeen] = useState(0);
  const [connected, setConnected] = useState(false);
  const [device, setDevice] = useState<GlassesInfo | null>(null);
  const [previewFrame, setPreviewFrame] = useState<string | null>(null);
  const [lastCapture, setLastCapture] = useState<Capture | null>(null);
  const [motion, setMotion] = useState<Motion>(STILL);
  /** Integrated head angle (deg) over the last windowMs, oldest first. */
  const [trace, setTrace] = useState<TracePoint[]>([]);
  const [detector] = useState(() => createGestureDetector(config.imu));
  const imu = useRef<{ samples: ImuSample[]; pos: TracePoint & { t: number }; trace: (TracePoint & { t: number })[] }>({
    samples: [],
    pos: { x: 0, y: 0, t: 0 },
    trace: [],
  });

  const handleImu = useEffectEvent((batch: ImuSample[]) => {
    if (!batch.length) return;
    const st = imu.current;
    const last = batch[batch.length - 1].t;
    st.samples = [...st.samples, ...batch].filter((s) => s.t > last - MOTION_MS && s.t <= last);
    for (const s of batch) {
      const dt = Math.min(Math.max((s.t - st.pos.t) / 1000, 0), 0.1);
      st.pos = { x: st.pos.x + s.yaw * dt, y: st.pos.y + s.pitch * config.imu.pitchSign * dt, t: s.t };
      st.trace.push(st.pos);
    }
    st.trace = st.trace.filter((p) => p.t > last - config.imu.windowMs && p.t <= last);
    setMotion(toMotion(st.samples));
    setTrace(st.trace.map(({ x, y }) => ({ x, y })));
    const g = detector.push(batch, Date.now());
    if (g) onGesture?.(g);
  });

  const handleSignal = useEffectEvent((msg: Parameters<Parameters<AppLink["onSignal"]>[0]>[0]) => {
    setLastSeen(Date.now());
    setConnected(true);
    switch (msg.type) {
      case "hello":
        setDevice(msg.device);
        break;
      case "preview":
        setPreviewFrame(msg.frame);
        break;
      case "imu":
        handleImu(msg.samples);
        break;
      case "tap":
        onTap?.();
        break;
      case "capture":
        setLastCapture(msg);
        onCapture?.(msg);
        break;
      case "bye":
        setConnected(false);
        setDevice(null);
        setPreviewFrame(null);
        setMotion(STILL);
        setTrace([]);
        break;
    }
  });

  useEffect(() => {
    const l = openAppLink();
    const off = l.onSignal(handleSignal);
    const ping = () => l.send({ type: "ping", t: Date.now() });
    ping();
    const timer = setInterval(ping, PING_MS);
    link.current = l;
    return () => {
      clearInterval(timer);
      off();
      l.close();
      link.current = null;
    };
  }, []);

  // Connected = any signal in the last 3 s.
  useEffect(() => {
    if (!connected) return;
    const t = setTimeout(() => {
      setConnected(false);
      setMotion(STILL);
      setTrace([]);
    }, Math.max(0, lastSeen + STALE_MS - Date.now()));
    return () => clearTimeout(t);
  }, [connected, lastSeen]);

  useEffect(() => {
    if (gestureArmKey === null) detector.disarm();
    else detector.arm(Date.now());
  }, [gestureArmKey, detector]);

  const requestCapture = useCallback(() => link.current?.send({ type: "capture-request", t: Date.now() }), []);
  const sendStatus = useCallback(
    (state: PipelineState, text?: string) => link.current?.send({ type: "status", state, text, t: Date.now() }),
    [],
  );

  return {
    connected,
    device: connected ? device : null,
    previewFrame: connected ? previewFrame : null,
    lastCapture,
    motion,
    trace,
    requestCapture,
    sendStatus,
  };
}
