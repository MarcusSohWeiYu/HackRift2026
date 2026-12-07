"use client";

import type { AppCommand, GlassesSignal } from "@/lib/types";

// Transport between the glasses and the dashboard.
// shortcut: BroadcastChannel only links tabs in the same browser profile; it works on
// localhost and Vercel alike. Swap in a WebSocket or Upstash relay here if the glasses
// ever run on a separate device.
const CHANNEL = "voca-glasses";

type Envelope = { from: "glasses"; msg: GlassesSignal } | { from: "app"; msg: AppCommand };

export type Unsubscribe = () => void;

export type GlassesLink = {
  send(msg: GlassesSignal): void;
  onCommand(cb: (cmd: AppCommand) => void): Unsubscribe;
  close(): void;
};

export type AppLink = {
  send(cmd: AppCommand): void;
  onSignal(cb: (msg: GlassesSignal) => void): Unsubscribe;
  close(): void;
};

function listen<T>(ch: BroadcastChannel, from: Envelope["from"], cb: (m: T) => void): Unsubscribe {
  const handler = (e: MessageEvent<Envelope>) => {
    if (e.data?.from === from) cb(e.data.msg as T);
  };
  ch.addEventListener("message", handler);
  return () => ch.removeEventListener("message", handler);
}

/** Used by the glasses side (the simulator page). */
export function openGlassesLink(): GlassesLink {
  const ch = new BroadcastChannel(CHANNEL);
  return {
    send: (msg) => ch.postMessage({ from: "glasses", msg } satisfies Envelope),
    onCommand: (cb) => listen<AppCommand>(ch, "app", cb),
    close: () => ch.close(),
  };
}

/** Used by the dashboard. */
export function openAppLink(): AppLink {
  const ch = new BroadcastChannel(CHANNEL);
  return {
    send: (cmd) => ch.postMessage({ from: "app", msg: cmd } satisfies Envelope),
    onSignal: (cb) => listen<GlassesSignal>(ch, "glasses", cb),
    close: () => ch.close(),
  };
}
