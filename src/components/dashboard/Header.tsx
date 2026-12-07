import { Brain, Camera, Check, ChevronRight, Ear, ExternalLink, Mic, Pointer, ThumbsUp, Volume2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import type { StreamStatus } from "@/hooks/useSession";
import type { Lang, PipelineState } from "@/lib/types";
import { cn } from "@/lib/utils";

const STEPS = [
  { label: "Point", icon: Pointer },
  { label: "Capture", icon: Camera },
  { label: "Hear", icon: Ear },
  { label: "Understand", icon: Brain },
  { label: "Confirm", icon: ThumbsUp },
  { label: "Speak", icon: Volume2 },
] as const;

/** [first active step, last active step] for each phase (analysing covers Hear + Understand). */
const ACTIVE: Record<PipelineState, [number, number]> = {
  idle: [0, 0],
  capturing: [1, 1],
  analysing: [2, 3],
  confirming: [4, 4],
  speaking: [5, 5],
  error: [3, 3],
};

export function PipelineStepper({ phase, connected }: { phase: PipelineState; connected: boolean }) {
  const [from, to] = ACTIVE[phase];
  return (
    <ol className="flex max-w-full items-center gap-0.5 overflow-x-auto" aria-label="Pipeline">
      {STEPS.map(({ label, icon: Icon }, i) => {
        const done = i < from;
        const active = i >= from && i <= to && (phase !== "idle" || connected);
        const error = active && phase === "error";
        return (
          <li key={label} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-4 text-muted-foreground/60" aria-hidden />}
            <span
              aria-current={active ? "step" : undefined}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-base font-medium whitespace-nowrap transition-colors duration-200",
                active ? "bg-primary text-primary-foreground" : done ? "text-foreground" : "text-muted-foreground",
                error && "bg-destructive text-white",
              )}
            >
              {done ? <Check className="size-4" aria-hidden /> : <Icon className="size-4" aria-hidden />}
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function Header({
  phase,
  stream,
  connected,
  profileName,
  lang,
  onLang,
  canCapture,
  onSpeak,
}: {
  phase: PipelineState;
  stream: StreamStatus;
  connected: boolean;
  profileName: string | null;
  lang: Lang;
  onLang: (l: Lang) => void;
  canCapture: boolean;
  onSpeak: () => void;
}) {
  const focus = "focus-visible:ring-foreground/40";
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex items-baseline gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Voca</h1>
        {profileName && <span className="text-lg text-muted-foreground">for {profileName}</span>}
        <span className="inline-flex items-center gap-1.5 self-center text-base font-medium">
          <span
            aria-hidden
            className={cn(
              "size-2.5 rounded-full",
              stream !== "open" ? "animate-pulse bg-amber-500 motion-reduce:animate-none" : connected ? "bg-green-600" : "bg-muted-foreground/50",
            )}
          />
          <span aria-live="polite">{stream === "connecting" ? "Connecting…" : stream === "reconnecting" ? "Reconnecting…" : connected ? "Connected" : "No glasses"}</span>
        </span>
      </div>

      <PipelineStepper phase={phase} connected={connected} />

      <div className="flex flex-wrap items-center gap-2">
        <a href="/glasses" target="_blank" rel="noopener" className={cn(buttonVariants({ variant: "outline" }), "h-10 px-3 text-base", focus)}>
          <ExternalLink data-icon="inline-start" />
          <span className="2xl:hidden">Simulator</span>
          <span className="hidden 2xl:inline">Open glasses simulator</span>
        </a>
        <div role="group" aria-label="Output language" className="inline-flex rounded-lg border p-0.5">
          {(["en", "zh"] as const).map((l) => (
            <Button
              key={l}
              variant={lang === l ? "default" : "ghost"}
              aria-pressed={lang === l}
              onClick={() => onLang(l)}
              className={cn("h-9 px-3 text-base", focus)}
            >
              {l === "en" ? "EN" : "中文"}
            </Button>
          ))}
        </div>
        <Button onClick={onSpeak} disabled={!canCapture} className={cn("h-10 gap-2 px-4 text-base", focus)}>
          <Mic data-icon="inline-start" />
          Speak
          <Kbd className="bg-primary-foreground/20 text-primary-foreground">Space</Kbd>
        </Button>
      </div>
    </header>
  );
}
