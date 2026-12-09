// Server only. The one live pipeline: SessionState, the last capture/preview and the SSE subscribers.
// Kept on globalThis so `next dev` hot reloads reuse it instead of starting a second hub.
import { config } from "@/config";
import { initialState, reducer, type Action } from "@/lib/pipeline";
import type { CaptureView, GlassesInfo, Lang, Profile, SessionState, StreamEvents } from "@/lib/types";
import profileJson from "../../../data/profile.json";

type Send = (chunk: string) => void;
type Hub = {
  state: SessionState;
  capture: CaptureView | null;
  preview: StreamEvents["preview"] | null;
  /** Send → role. The companion phone only gets `state` (no camera previews or captures it never shows). */
  subscribers: Map<Send, string>;
  glassesTimer?: ReturnType<typeof setTimeout>;
};

const g = globalThis as typeof globalThis & { __vocaHub?: Hub };
const hub = (g.__vocaHub ??= {
  state: initialState((profileJson as Profile).outputLanguage as Lang),
  capture: null,
  preview: null,
  subscribers: new Map<Send, string>(),
});

export const getState = () => hub.state;
export const getCapture = () => hub.capture;

/** One SSE message. JSON.stringify never emits raw newlines, so one `data:` line is enough. */
export function encode<K extends keyof StreamEvents>(event: K, data: StreamEvents[K]): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export function broadcast<K extends keyof StreamEvents>(event: K, data: StreamEvents[K]) {
  const chunk = encode(event, data);
  for (const [send, role] of hub.subscribers) if (event === "state" || role !== "companion") send(chunk);
}

/** Runs the reducer; broadcasts `state` when it changed. Returns the new state. */
export function dispatch(action: Action): SessionState {
  const next = reducer(hub.state, action);
  if (next !== hub.state) {
    hub.state = next;
    broadcast("state", next);
  }
  return next;
}

/** A new subscriber gets the state, latest preview and latest capture straight away. */
export function subscribe(send: Send, role: string): () => void {
  hub.subscribers.set(send, role);
  console.log(`stream: ${role} connected (${hub.subscribers.size} open)`);
  const companions = () => dispatch({ type: "companion", on: [...hub.subscribers.values()].includes("companion") });
  if (role === "companion") companions();
  send(encode("state", hub.state));
  if (role !== "companion" && hub.preview) send(encode("preview", hub.preview));
  if (role !== "companion" && hub.capture) send(encode("capture", hub.capture));
  return () => {
    if (hub.subscribers.delete(send)) console.log(`stream: ${role} closed (${hub.subscribers.size} open)`);
    if (role === "companion") companions();
  };
}

/** Glasses count as connected while frames keep arriving (config.glassesTimeoutMs). */
export function sawGlasses(device?: GlassesInfo) {
  clearTimeout(hub.glassesTimer);
  const { connected, device: known } = hub.state.glasses;
  if (!connected || (device && device.id !== known?.id)) dispatch({ type: "glasses", connected: true, device });
  hub.glassesTimer = setTimeout(() => dispatch({ type: "glasses", connected: false }), config.glassesTimeoutMs);
}

export function setPreview(preview: StreamEvents["preview"]) {
  hub.preview = preview;
  broadcast("preview", preview);
}

export function setCapture(capture: CaptureView | null) {
  hub.capture = capture;
  if (capture) broadcast("capture", capture);
}
