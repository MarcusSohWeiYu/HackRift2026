// Server only. What the API routes ask the pipeline to do: captures, gestures and dashboard controls.
import { INTERPRET_FAILED, interpret, partnerLine } from "@/lib/ai/interpret";
import { getStore } from "@/lib/store/Store";
import type { CaptureView, ControlBody, ConversationTurn, FrameUpload, Gesture, InterpretResult, Lang } from "@/lib/types";
import { broadcast, dispatch, getCapture, getState, setCapture } from "./hub";
import { audioUrl, pregenerate, ttsStatuses, voiceOn } from "./tts";

const PARTIAL_MIN_MS = 80;
/** How long panel ④ shows "No" before the next candidate (SPEC §7). */
const VERDICT_MS = 700;
/** Longest a sentence may stay in "speaking" when no screen reports `spoken`. */
const SPEAK_MAX_MS = 12_000;

/** Server local time as ISO 8601 with the UTC offset, e.g. 2026-12-09T15:10:00+08:00 (localhost = the wearer's clock). */
function localIsoTime(d = new Date()): string {
  const pad = (n: number) => String(Math.trunc(Math.abs(n))).padStart(2, "0");
  const off = -d.getTimezoneOffset();
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${off >= 0 ? "+" : "-"}${pad(off / 60)}:${pad(off % 60)}`
  );
}

/** The ongoing conversation (D-032): partner lines heard in clips and the wearer's confirmed sentences. */
const CONVO_IDLE_MS = 10 * 60_000;
const CONVO_MAX = 12;
const cg = globalThis as typeof globalThis & { __vocaConvo?: { turns: ConversationTurn[]; at: number } };
const convo = (cg.__vocaConvo ??= { turns: [], at: 0 });
function conversation(): ConversationTurn[] {
  if (Date.now() - convo.at > CONVO_IDLE_MS) convo.turns = []; // a long pause starts a new conversation
  return convo.turns;
}
function addTurn(who: ConversationTurn["who"], text: string) {
  const t = text.trim();
  if (!t) return;
  convo.turns = [...conversation(), { who, text: t }].slice(-CONVO_MAX);
  convo.at = Date.now();
}

/** Starts audio for every candidate of the current run in the session language and keeps state.tts in sync. */
function speakAhead(run: number, candidates: InterpretResult["candidates"], lang: Lang) {
  const sync = () => {
    const s = getState();
    if (s.run === run) dispatch({ type: "tts", run, tts: ttsStatuses(run, s.language, candidates.length) });
  };
  pregenerate(run, candidates.map((c) => c.text), lang, sync);
  return ttsStatuses(run, lang, candidates.length);
}

/** Streams the interpretation into state: partial results at most every PARTIAL_MIN_MS, then the result. */
async function runInterpret(capture: CaptureView) {
  const { run } = capture;
  let last = 0;
  let pending: Partial<InterpretResult> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    timer = undefined;
    last = Date.now();
    if (pending) dispatch({ type: "partial", run, result: pending });
    pending = null;
  };
  const onPartial = (p: Partial<InterpretResult>) => {
    pending = p;
    if (!timer) timer = setTimeout(flush, Math.max(0, last + PARTIAL_MIN_MS - Date.now()));
  };

  try {
    const result = await interpret(
      {
        image: capture.image,
        pointing: capture.pointing,
        point: capture.point,
        audio: capture.audio ?? "",
        audioMime: capture.audioMime ?? "",
        speechText: capture.speechText,
        conversation: conversation(),
        outputLanguage: getState().language,
        localTime: localIsoTime(),
      },
      onPartial,
    );
    clearTimeout(timer);
    if (getState().run !== run) return;
    addTurn("partner", result.partner_said || partnerLine(result.transcript_guess));
    // Only the other person spoke: remember it, then go back to listening without an error.
    if (!result.candidates.length && result.partner_said) return void dispatch({ type: "reset" });
    const tts = speakAhead(run, result.candidates, getState().language);
    dispatch({ type: "result", run, result, tts });
    // Clear speech needs no check (D-034): say it straight away, as if the wearer nodded.
    if (result.clear) void confirm("nod");
  } catch {
    clearTimeout(timer);
    dispatch({ type: "fail", run, error: INTERPRET_FAILED });
  }
}

// Dashboard-mic speech sent with a capture-request, waiting for the glasses' frame.
// On globalThis because each API route may get its own copy of this module.
const g = globalThis as typeof globalThis & { __vocaPendingSpeech?: { audio: string; audioMime: string } | null };

/** Returns the new run, or null when the pipeline is busy (analysing or speaking). */
export function startCapture(frame: FrameUpload): number | null {
  const before = getState().run;
  const { run } = dispatch({ type: "captured" });
  if (run === before) return null;
  const pending = g.__vocaPendingSpeech;
  g.__vocaPendingSpeech = null;
  // The glasses' own speech wins; the dashboard mic fills in when they sent none.
  const own = frame.audio || frame.speechText;
  const { image, pointing, point, speechText } = frame;
  const { audio, audioMime } = own || !pending ? frame : pending;
  const capture: CaptureView = { image, pointing, point, audio, audioMime, speechText, run };
  setCapture(capture);
  void runInterpret(capture); // background: the frame request answers 202 straight away
  return run;
}

/** Nod = Yes, shake = No. Only counts while a candidate is waiting for an answer. */
export async function confirm(gesture: Gesture): Promise<boolean> {
  const s = getState();
  if (s.phase !== "confirming" || s.verdict || !s.result) return false;

  if (gesture === "shake") {
    dispatch({ type: "no" });
    setTimeout(() => dispatch({ type: "advance" }), VERDICT_MS);
    return true;
  }

  const url = voiceOn() ? audioUrl(s.run, s.index, s.language) : undefined;
  const next = dispatch({ type: "yes", audioUrl: url });
  if (!next.spoken) return false;
  addTurn("wearer", next.spoken.text);
  // Nobody may be playing the voice (no dashboard open, sound blocked): don't stay in "speaking" forever.
  const run = next.run;
  setTimeout(() => getState().run === run && dispatch({ type: "spoken" }), SPEAK_MAX_MS);
  try {
    await getStore().appendHistory({
      text: next.spoken.text,
      language: next.spoken.lang,
      urgency: s.result.urgency ?? "none",
      candidateRank: s.index + 1,
      attempts: s.attempts,
      createdAt: new Date().toISOString(),
      heard: (s.result.wearer_said || s.result.transcript_guess?.replace(/^.*wearer:\s*/i, ""))?.slice(0, 300) || undefined,
    });
  } catch (e) {
    console.error("history: append failed:", e instanceof Error ? e.message : String(e));
  }
  return true;
}

/** Dashboard actions. Returns false when the action did nothing in the current phase. */
export function control(body: ControlBody): boolean {
  const before = getState();
  switch (body.action) {
    case "capture-request": {
      const s = dispatch({ type: "capture-start" });
      if (s.phase !== "capturing") return false;
      g.__vocaPendingSpeech = body.audio ? { audio: body.audio, audioMime: body.audioMime ?? "" } : null;
      broadcast("command", { type: "capture-request", t: Date.now() });
      return true;
    }
    case "retry": {
      const capture = getCapture();
      if (!capture) return dispatch({ type: "reset" }) !== before;
      const { run } = dispatch({ type: "retry" });
      const again = { ...capture, run };
      setCapture(again);
      void runInterpret(again);
      return true;
    }
    case "reset":
      setCapture(null);
      g.__vocaPendingSpeech = null;
      convo.turns = [];
      return dispatch({ type: "reset" }) !== before;
    case "spoken":
      return dispatch({ type: "spoken" }) !== before;
    case "browse":
      return dispatch({ type: "browse", delta: body.delta }) !== before;
  }
}
