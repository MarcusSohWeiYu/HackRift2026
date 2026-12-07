"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useSession } from "@/hooks/useSession";
import { useSpeaker } from "@/hooks/useSpeaker";
import { confirm, control, getProfile } from "@/lib/api";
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
  const speaker = useSpeaker(s);
  const [profileName, setProfileName] = useState<string | null>(null);

  const glasses = connected && s.glasses.connected;
  const confirmable = connected && s.phase === "confirming" && !s.verdict && !s.exhausted && !!s.result?.candidates?.[s.index];
  const canCapture = glasses && (s.phase === "idle" || s.phase === "error" || (s.phase === "confirming" && s.exhausted));

  const startCapture = () => canCapture && control({ action: "capture-request" });
  const yes = () => confirmable && confirm("nod");
  const no = () => confirmable && confirm("shake");

  useEffect(() => {
    getProfile()
      .then((p) => setProfileName(p.name))
      .catch(() => {});
  }, []);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case " ":
        e.preventDefault();
        startCapture();
        break;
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
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const frozen = !!capture && ["analysing", "confirming", "speaking", "error"].includes(s.phase);

  return (
    <div className="flex min-h-dvh flex-col gap-3 bg-muted/60 p-3 text-foreground selection:bg-primary selection:text-primary-foreground lg:h-dvh lg:overflow-hidden">
      <Header
        phase={s.phase}
        stream={status}
        connected={glasses}
        profileName={profileName}
        lang={s.language}
        onLang={(language) => language !== s.language && control({ action: "set-language", language })}
        canCapture={canCapture}
        onSpeak={startCapture}
      />
      <main className="grid flex-1 grid-cols-1 gap-3 lg:min-h-0 lg:grid-cols-2 lg:grid-rows-[minmax(0,0.9fr)_minmax(0,1.1fr)_auto]">
        <LivePanel
          connected={glasses}
          device={s.glasses.device ?? null}
          frame={frozen ? capture.image : (preview?.image ?? null)}
          frozen={frozen}
          motion={preview?.motion ?? STILL}
          trace={trace}
          className="min-h-80 lg:min-h-0"
        />
        <HeardPanel phase={s.phase} capture={capture} result={s.result} />
        <DecisionPanel state={s} className="lg:order-4" />
        <ConfirmPanel
          state={s}
          canCapture={canCapture}
          onYes={yes}
          onNo={no}
          onRetry={() => control({ action: "retry" })}
          onCapture={startCapture}
          className="lg:order-3"
        />
        <SpokenPanel state={s} voice={speaker.voice} needsSound={speaker.needsSound} onEnableSound={speaker.enableSound} className="lg:order-5 lg:col-span-2" />
      </main>
    </div>
  );
}
