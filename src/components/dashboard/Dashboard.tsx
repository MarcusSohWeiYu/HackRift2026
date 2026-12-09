"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { toast } from "sonner";
import { useMicRecorder } from "@/hooks/useMicRecorder";
import { useSession } from "@/hooks/useSession";
import { useSpeaker } from "@/hooks/useSpeaker";
import { confirm, control, getProfile, sendFrame } from "@/lib/api";
import { ConfirmPanel } from "./ConfirmPanel";
import { DecisionPanel } from "./DecisionPanel";
import { Header } from "./Header";
import { HeardPanel } from "./HeardPanel";
import { LivePanel } from "./LivePanel";
import { SpokenPanel } from "./SpokenPanel";

const STILL = { dx: 0, dy: 0, direction: "still" } as const;

/** Renders purely from server state (GET /api/stream); every action is a POST. */
export function Dashboard() {
  const { connected, status, state: s, preview, capture, trace } = useSession();
  // One device speaks: the companion phone when it's open (D-033); the laptop dashboard only shows then.
  const speaker = useSpeaker(s, !s.companion && s.glasses.device?.id !== "phone");
  const mic = useMicRecorder();
  const [profileName, setProfileName] = useState<string | null>(null);

  const glasses = connected && s.glasses.connected;
  const confirmable = connected && s.phase === "confirming" && !s.verdict && !s.exhausted && !!s.result?.candidates?.[s.index];
  const ready = s.phase === "idle" || s.phase === "error" || (s.phase === "confirming" && s.exhausted);
  const canCapture = glasses && ready;
  // This computer's mic is the ear: alone it sends a capture with no picture; with glasses it
  // rides along with the capture request (the phone-as-glasses has no mic of its own).
  const micOk = mic.status !== "denied" && mic.status !== "unavailable";
  const canListen = connected && ready && (micOk || !glasses);
  const listening = mic.status === "requesting" || mic.status === "recording";

  const startCapture = () => canCapture && control({ action: "capture-request" });
  const toggleListen = () => (listening ? mic.stop() : canListen && void mic.start());
  const onSpeak = () => (canCapture && !micOk ? startCapture() : toggleListen());
  const yes = () => confirmable && confirm("nod");
  const no = () => confirmable && confirm("shake");

  // A finished recording goes with a capture request to the glasses, or alone as a capture with no picture.
  const sendRecording = useEffectEvent((r: NonNullable<typeof mic.recording>) => {
    if (glasses) control({ action: "capture-request", audio: r.audio, audioMime: r.mime });
    else sendFrame({ kind: "capture", pointing: false, audio: r.audio, audioMime: r.mime });
    mic.clear();
  });
  useEffect(() => {
    if (mic.recording) sendRecording(mic.recording);
  }, [mic.recording]);

  useEffect(() => {
    if (mic.status === "denied") toast.error("Microphone blocked. Allow it in the browser's site settings.");
    if (mic.status === "unavailable") toast.error("No microphone available on this computer.");
  }, [mic.status]);

  useEffect(() => {
    getProfile()
      .then((p) => setProfileName(p.name))
      .catch(() => {});
  }, []);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === " ") {
      e.preventDefault();
      // Hold Space to talk into this computer's mic, release to send (with the glasses' frame when connected).
      // Mic blocked: Space just asks the glasses to capture.
      if (e.type === "keyup") {
        if (listening) mic.stop();
      } else if (e.repeat) {
        // held key: keep recording
      } else if (canCapture && !micOk) startCapture();
      else if (canListen) void mic.start();
      return;
    }
    if (e.repeat || e.type !== "keydown") return;
    switch (e.key) {
      case "y":
      case "Y":
        yes();
        break;
      case "n":
      case "N":
        no();
        break;
      case "ArrowRight":
      case "ArrowLeft":
        if (confirmable) control({ action: "browse", delta: e.key === "ArrowRight" ? 1 : -1 });
        break;
    }
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", h);
    window.addEventListener("keyup", h);
    return () => {
      window.removeEventListener("keydown", h);
      window.removeEventListener("keyup", h);
    };
  }, []);

  const frozen = !!capture && ["analysing", "confirming", "speaking", "error"].includes(s.phase);

  return (
    <div className="flex min-h-dvh flex-col gap-3 bg-muted/60 p-3 text-foreground selection:bg-primary selection:text-primary-foreground">
      <Header
        phase={s.phase}
        stream={status}
        connected={glasses}
        profileName={profileName}
        canCapture={canCapture || canListen || listening}
        listening={listening}
        onSpeak={onSpeak}
      />
      <main className="grid flex-1 grid-cols-1 gap-3 lg:min-h-0 lg:grid-cols-2 lg:grid-rows-[minmax(min-content,0.9fr)_minmax(min-content,1.1fr)_auto]">
        <LivePanel
          connected={glasses}
          device={s.glasses.device ?? null}
          frame={frozen ? (capture.image ?? null) : (preview?.image ?? null)}
          frozen={frozen}
          motion={preview?.motion ?? STILL}
          trace={trace}
          className="min-h-80 lg:min-h-0"
        />
        <HeardPanel phase={listening ? "capturing" : s.phase} source={listening || !glasses ? "laptop" : "glasses"} capture={capture} result={s.result} />
        <DecisionPanel state={s} className="lg:order-4" />
        <ConfirmPanel
          state={s}
          canCapture={canCapture || canListen}
          onYes={yes}
          onNo={no}
          onRetry={() => control({ action: "retry" })}
          onCapture={onSpeak}
          className="lg:order-3"
        />
        <SpokenPanel state={s} needsSound={speaker.needsSound} onEnableSound={speaker.enableSound} className="lg:order-5 lg:col-span-2" />
      </main>
    </div>
  );
}
