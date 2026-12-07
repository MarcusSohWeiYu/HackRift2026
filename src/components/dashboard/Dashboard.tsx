"use client";

import { useEffect, useEffectEvent, useReducer, useState } from "react";
import { toast } from "sonner";
import { config } from "@/config";
import { useGlasses } from "@/hooks/useGlasses";
import { getProfile, interpret, localIsoTime, postHistory } from "@/lib/api";
import { initialState, reducer, type Capture } from "@/lib/state";
import { speak } from "@/lib/tts/speak";
import type { Lang } from "@/lib/types";
import { ConfirmPanel } from "./ConfirmPanel";
import { DecisionPanel } from "./DecisionPanel";
import { Header } from "./Header";
import { HeardPanel } from "./HeardPanel";
import { LivePanel } from "./LivePanel";
import { SpokenPanel } from "./SpokenPanel";

/** How long ❌ NO stays on screen before the next candidate. */
const NO_FLASH_MS = 600;

export function Dashboard() {
  const [s, dispatch] = useReducer(reducer, initialState);
  const [lang, setLang] = useState<Lang>("en");
  const [profileName, setProfileName] = useState<string | null>(null);

  const candidate = s.result?.candidates[s.index];
  const confirmable = s.phase === "confirming" && !s.verdict && !!candidate;

  const confirmYes = () => {
    if (!confirmable || !s.result) return;
    const text = lang === "zh" ? candidate.text_zh : candidate.text;
    dispatch({ type: "yes", lang });
    speak(text, lang)
      .catch((e: Error) => toast.error(e.message))
      .finally(() => dispatch({ type: "spoken" }));
    postHistory({ text, language: lang, urgency: s.result.urgency, candidateRank: s.index + 1, attempts: s.attempts }).catch(() =>
      toast.error("Couldn't save this sentence to history."),
    );
  };
  const confirmNo = () => confirmable && dispatch({ type: "no" });

  const glasses = useGlasses({
    gestureArmKey: confirmable ? `${s.run}:${s.index}` : null,
    onTap: () => dispatch({ type: "capture-start" }),
    onCapture: (capture) => dispatch({ type: "captured", capture }),
    onGesture: (g) => (g === "nod" ? confirmYes() : confirmNo()),
  });
  const { connected, sendStatus, requestCapture } = glasses;

  const canCapture = connected && (s.phase === "idle" || s.phase === "error");
  const startCapture = () => {
    if (!connected) {
      toast.error("No glasses connected. Open the glasses simulator first.");
      return;
    }
    if (!canCapture) return;
    dispatch({ type: "capture-start" });
    requestCapture();
  };

  useEffect(() => {
    getProfile()
      .then((p) => setProfileName(p.name))
      .catch(() => {});
  }, []);

  // POST /api/interpret for each new capture (and on Retry, which bumps `run`).
  const callInterpret = useEffectEvent((run: number, c: Capture, signal: AbortSignal) => {
    interpret(
      {
        image: c.frame,
        pointing: c.pointing,
        audio: c.audio ?? "",
        audioMime: c.audioMime ?? "",
        speechText: c.speechText,
        outputLanguage: lang,
        localTime: localIsoTime(),
      },
      signal,
    ).then(
      (result) => dispatch({ type: "result", run, result }),
      (e: Error) => !signal.aborted && dispatch({ type: "fail", run, error: e.message }),
    );
  });
  const analysing = s.phase === "analysing";
  useEffect(() => {
    if (!analysing || !s.capture) return;
    const ctl = new AbortController();
    callInterpret(s.run, s.capture, ctl.signal);
    return () => ctl.abort();
  }, [analysing, s.run, s.capture]);

  // The glasses should send a capture soon after a tap / capture-request.
  useEffect(() => {
    if (s.phase !== "capturing") return;
    const t = setTimeout(() => dispatch({ type: "fail", error: "No recording arrived from the glasses." }), config.maxRecordMs + 5000);
    return () => clearTimeout(t);
  }, [s.phase]);

  useEffect(() => {
    if (s.verdict !== "no") return;
    const t = setTimeout(() => dispatch({ type: "advance" }), NO_FLASH_MS);
    return () => clearTimeout(t);
  }, [s.verdict]);

  // Tell the glasses what's happening (LED / earpiece feedback).
  const candidateText = candidate ? (lang === "zh" ? candidate.text_zh : candidate.text) : "";
  useEffect(() => {
    const text = {
      idle: s.exhausted ? "Try again" : "Ready",
      capturing: "Listening…",
      analysing: "Thinking…",
      confirming: s.verdict === "no" ? "No" : `Nod to say: ${candidateText}`,
      speaking: "Speaking",
      error: "Sorry, try again",
    }[s.phase];
    sendStatus(s.phase, text);
  }, [s.phase, s.verdict, s.exhausted, candidateText, connected, sendStatus]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case " ":
        e.preventDefault();
        startCapture();
        break;
      case "y":
      case "Y":
        confirmYes();
        break;
      case "n":
      case "N":
        confirmNo();
        break;
      case "ArrowRight":
        dispatch({ type: "browse", delta: 1 });
        break;
      case "ArrowLeft":
        dispatch({ type: "browse", delta: -1 });
        break;
    }
  });
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const frozen = !!s.capture && ["analysing", "confirming", "speaking", "error"].includes(s.phase);

  return (
    <div className="flex min-h-dvh flex-col gap-3 bg-muted/60 p-3 text-foreground selection:bg-primary selection:text-primary-foreground lg:h-dvh lg:overflow-hidden">
      <Header
        phase={s.phase}
        connected={connected}
        profileName={profileName}
        lang={lang}
        onLang={setLang}
        canCapture={canCapture}
        onSpeak={startCapture}
      />
      <main className="grid flex-1 grid-cols-1 gap-3 lg:min-h-0 lg:grid-cols-2 lg:grid-rows-[minmax(0,0.9fr)_minmax(0,1.1fr)_auto]">
        <LivePanel
          connected={connected}
          device={glasses.device}
          frame={frozen ? s.capture!.frame : glasses.previewFrame}
          frozen={frozen}
          motion={glasses.motion}
          trace={glasses.trace}
          className="min-h-80 lg:min-h-0"
        />
        <HeardPanel phase={s.phase} capture={s.capture} result={s.result} />
        <DecisionPanel phase={s.phase} result={s.result} index={s.index} verdict={s.verdict} lang={lang} className="lg:order-4" />
        <ConfirmPanel
          state={s}
          lang={lang}
          canCapture={canCapture}
          onYes={confirmYes}
          onNo={confirmNo}
          onRetry={() => dispatch({ type: "retry" })}
          onCapture={startCapture}
          className="lg:order-3"
        />
        <SpokenPanel state={s} className="lg:order-5 lg:col-span-2" />
      </main>
    </div>
  );
}
