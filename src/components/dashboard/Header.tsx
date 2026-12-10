import { Brain, Camera, Check, ChevronRight, Ear, ExternalLink, Glasses, Mic, Pointer, RotateCcw, Smartphone, ThumbsUp, UserCog, Volume2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import type { StreamStatus } from "@/hooks/useSession";
import { control } from "@/lib/api";
import type { PipelineState } from "@/lib/types";
import { cn } from "@/lib/utils";

const STEPS = [
  { label: "Point", icon: Pointer },
  { label: "Capture", icon: Camera },
  { label: "Hear", icon: Ear },
  { label: "Understand", icon: Brain },
  { label: "Confirm", icon: ThumbsUp },
  { label: "Speak", icon: Volume2 },
] as const;

/** The other screens, so judges can open each one from the dashboard. */
const VIEWS = [
  { href: "/glasses", label: "Glasses view", icon: Glasses },
  { href: "/companion", label: "Companion", icon: Smartphone },
  { href: "/helper", label: "Helper", icon: UserCog },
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
                "inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-lg font-medium whitespace-nowrap transition-colors duration-200",
                active ? "bg-primary text-primary-foreground" : done ? "text-foreground" : "text-muted-foreground",
                error && "bg-destructive text-white",
              )}
            >
              {done ? <Check className="size-5" aria-hidden /> : <Icon className="size-5" aria-hidden />}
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
  canCapture,
  listening,
  onSpeak,
}: {
  phase: PipelineState;
  stream: StreamStatus;
  connected: boolean;
  profileName: string | null;
  canCapture: boolean;
  /** The dashboard's own mic is recording (no glasses connected). */
  listening: boolean;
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
          <span aria-live="polite">{stream === "connecting" ? "Connecting…" : stream === "reconnecting" ? "Reconnecting…" : connected ? "Connected" : "No glasses · using this computer's mic"}</span>
        </span>
      </div>

      <PipelineStepper phase={phase} connected={connected} />

      <div className="flex flex-wrap items-center gap-2">
        <nav aria-label="Demo views" className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed px-2 py-1">
          <span className="px-1 text-sm font-semibold tracking-wide text-muted-foreground uppercase">Demo views</span>
          {VIEWS.map(({ href, label, icon: Icon }) => (
            <a key={href} href={href} target="_blank" rel="noopener" className={cn(buttonVariants({ variant: "outline" }), "h-10 px-3 text-base", focus)}>
              <Icon data-icon="inline-start" />
              {label}
            </a>
          ))}
        </nav>
        <a href="/menus" target="_blank" rel="noopener" className={cn(buttonVariants({ variant: "outline" }), "h-10 px-3 text-base", focus)}>
          <ExternalLink data-icon="inline-start" />
          Sample menus
        </a>
        <a href="/glasses/test" target="_blank" rel="noopener" className={cn(buttonVariants({ variant: "outline" }), "h-10 px-3 text-base", focus)}>
          <ExternalLink data-icon="inline-start" />
          Test bench
        </a>
        <Button variant="outline" onClick={() => control({ action: "reset" })} className={cn("h-10 gap-2 px-3 text-base", focus)}>
          <RotateCcw data-icon="inline-start" />
          Reset
        </Button>
        <Button
          onClick={onSpeak}
          disabled={!canCapture}
          aria-pressed={listening}
          className={cn("h-10 gap-2 px-4 text-base", listening && "bg-destructive hover:bg-destructive/90", focus)}
        >
          <Mic data-icon="inline-start" />
          {listening ? "Listening… click to send" : "Speak"}
          <Kbd className="bg-primary-foreground/20 text-primary-foreground">{connected ? "Space" : "Hold Space"}</Kbd>
        </Button>
      </div>
    </header>
  );
}
