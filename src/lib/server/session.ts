// Server only. What the API routes ask the pipeline to do: captures, gestures and dashboard controls.
import { INTERPRET_FAILED, interpret, partnerLine, SYSTEM_ERRORS, tidy } from "@/lib/ai/interpret";
import { allowGeminiCalls } from "@/lib/ai/budget";
import { transcribeAudio } from "@/lib/ai/gemini";
import { getStore } from "@/lib/store/Store";
import type { CaptureView, ControlBody, ConversationTurn, FrameUpload, Gesture, HelperTurn, InterpretResult } from "@/lib/types";
import { broadcast, dispatch, getCapture, getState, setCapture } from "./hub";
import { saveConfirmed } from "./learn";
import { audioUrl, pregenerate, setVoice, ttsStatuses, voiceOn } from "./tts";
import { mark } from "./timing";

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
  console.log(`context ${who}: "${t.slice(0, 120)}"`);
}

/**
 * Always-listening clip from while Voca was busy (thinking, asking or the wearer's voice level said "someone
 * else"): one transcript call, kept only as what the other person said. A clear single voice is the partner
 * (the wearer's speech is slurred); a slurred one alone is the wearer talking over a card, so it's dropped.
 */
async function hearContext(audio: string, audioMime: string) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !allowGeminiCalls(1)) return;
  try {
    const h = await transcribeAudio({ apiKey, audio, audioMime });
    addTurn("partner", partnerLine(h.text) || (h.fluent ? h.text : ""));
  } catch {} // out of credits etc.: the next real turn reports it
}

/** "Auto-speak clear speech" (companion setting). Off by default: every sentence waits for a Yes. */
const ag = globalThis as typeof globalThis & { __vocaAutoSpeak?: boolean };
const autoSpeak = () => ag.__vocaAutoSpeak === true;

/** Finished turns for the helper page, newest last, so a helper can fix what Voca got wrong. */
const TURNS_MAX = 30;
const tg = globalThis as typeof globalThis & { __vocaTurns?: HelperTurn[] };
// shortcut: kept in memory, a restart clears the list (the helper's fixes are saved); store it if helpers need older turns.
export const helperTurns = () => tg.__vocaTurns ?? [];
/** What Voca literally heard from the wearer. */
const heardOf = (r: Partial<InterpretResult>) =>
  (r.wearer_said || r.transcript_guess?.replace(/^.*wearer:\s*/i, ""))?.slice(0, 300) || undefined;
function logTurn(patientId: string, r: Partial<InterpretResult>, said: string | null) {
  const heard = heardOf(r);
  if (heard) tg.__vocaTurns = [...helperTurns(), { patientId, heard, said, at: new Date().toISOString() }].slice(-TURNS_MAX);
}

const texts = (r: Partial<InterpretResult>) => (r.candidates ?? []).map((c) => c.text);

/** Starts audio for the candidate on screen (only that one: the TTS rate limit) and keeps state.tts in sync. */
function speakShown() {
  const s = getState();
  const text = s.phase === "confirming" ? s.result?.candidates?.[s.index]?.text : undefined;
  if (!text || !s.result) return;
  const { run, result } = s;
  const sync = () => {
    if (getState().run !== run) return;
    const tts = ttsStatuses(texts(result), getState().language);
    if (tts[getState().index] === "ready") mark(run, "voiceReady");
    dispatch({ type: "tts", run, tts });
  };
  pregenerate(run, text, s.language, sync);
  sync();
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
    if (p.transcript_guess) mark(run, "transcript");
    if (p.candidates?.[0]?.text) mark(run, "firstGuess");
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
      // Fluent speech from one person is usually said as heard (D-034): with auto-speak on, start its voice
      // now, while step 2 still runs. Off (default), the card waits for a Yes anyway, so skip the extra TTS call (D-043).
      (h) => autoSpeak() && h.fluent && !/partner:/i.test(h.text) && pregenerate(run, tidy(h.text), getState().language),
    );
    clearTimeout(timer);
    if (getState().run !== run) return;
    mark(run, "guesses");
    addTurn("partner", result.partner_said || partnerLine(result.transcript_guess));
    // Only the other person spoke: remember it, then go back to listening without an error.
    if (!result.candidates.length && result.partner_said) return void dispatch({ type: "reset" });
    dispatch({ type: "result", run, result, tts: ttsStatuses(texts(result), getState().language) });
    speakShown();
    // Clear speech skips the check only when the wearer turned on "Auto-speak clear speech" (off by default).
    if (result.clear && autoSpeak()) void confirm("nod");
  } catch (e) {
    clearTimeout(timer);
    const msg = (e as Error)?.message;
    dispatch({ type: "fail", run, error: SYSTEM_ERRORS.includes(msg as never) ? msg : INTERPRET_FAILED });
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
  mark(run, "received");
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
    const { result } = s;
    setTimeout(async () => {
      dispatch({ type: "advance" });
      speakShown();
      if (getState().exhausted) logTurn((await getStore().getProfile()).id, result, null);
    }, VERDICT_MS);
    return true;
  }

  mark(s.run, "yes");
  // No cloud audio (none configured, or it failed): the speaking phone uses its built-in voice.
  const url = voiceOn() && s.tts[s.index] !== "failed" ? audioUrl(s.run, s.index, s.language) : undefined;
  const next = dispatch({ type: "yes", audioUrl: url });
  if (!next.spoken) return false;
  addTurn("wearer", next.spoken.text);
  const cap = getCapture();
  if (cap?.run === s.run) void saveConfirmed(cap.audio, cap.audioMime, next.spoken.text, heardOf(s.result));
  // Nobody may be playing the voice (no dashboard open, sound blocked): don't stay in "speaking" forever.
  const run = next.run;
  setTimeout(() => getState().run === run && dispatch({ type: "spoken" }), SPEAK_MAX_MS);
  try {
    const patientId = (await getStore().getProfile()).id;
    logTurn(patientId, s.result, next.spoken.text);
    await getStore().appendHistory({
      text: next.spoken.text,
      language: next.spoken.lang,
      urgency: s.result.urgency ?? "none",
      candidateRank: s.index + 1,
      attempts: s.attempts,
      createdAt: new Date().toISOString(),
      heard: heardOf(s.result),
      patientId,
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
    case "browse": {
      const moved = dispatch({ type: "browse", delta: body.delta }) !== before;
      speakShown();
      return moved;
    }
    case "dismiss":
      // "Say this?" left alone: drop it, but keep the conversation (unlike reset).
      return before.phase === "confirming" && dispatch({ type: "reset" }) !== before;
    case "voice":
      return setVoice(body.voice);
    case "auto-speak":
      ag.__vocaAutoSpeak = body.on;
      return true;
    case "camera":
      return dispatch({ type: "camera", on: body.on }) !== before;
    case "context":
      void hearContext(body.audio, body.audioMime);
      return true;
  }
}
