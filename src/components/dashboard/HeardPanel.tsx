import { Ear, Keyboard, MicOff, Mic } from "lucide-react";
import { useWaveform } from "@/hooks/useWaveform";
import type { CaptureView, InterpretResult, PipelineState } from "@/lib/types";
import { EmptyState, Label, Panel, Skeleton, StateSwap } from "./Panel";

function Waveform({ audio }: { audio: string }) {
  const bars = useWaveform(audio);
  if (bars === "error") return <p className="text-lg text-muted-foreground">Recording received (waveform unavailable).</p>;
  return (
    <div className="flex h-20 items-center gap-[3px]" role="img" aria-label="Waveform of the recording">
      {(bars ?? Array.from({ length: 64 }, () => 0)).map((b, i) => (
        <div
          key={i}
          className={bars ? "flex-1 rounded-full bg-foreground/80" : "flex-1 animate-pulse rounded-full bg-muted motion-reduce:animate-none"}
          style={{ height: `${Math.max(6, (bars ? b : 0.3) * 100)}%` }}
        />
      ))}
    </div>
  );
}

export function HeardPanel({
  phase,
  source,
  capture,
  result,
  active,
  className,
}: {
  phase: PipelineState;
  /** Who is listening: the glasses, or this computer's mic when no glasses are connected. */
  source: "glasses" | "laptop";
  capture: CaptureView | null;
  result: Partial<InterpretResult> | null;
  active?: boolean;
  className?: string;
}) {
  const heardNothing = capture && !capture.audio && !capture.speechText?.trim();

  return (
    <Panel n="②" title="What we heard" active={active} className={className}>
      {phase === "capturing" ? (
        <StateSwap>
          <EmptyState icon={<Mic />} title="Listening…">
            <p>
              {source === "glasses"
                ? "Speak now. The glasses record up to 6 seconds."
                : "Speak now into this computer's mic, up to 6 seconds. Release Space or click Speak to send."}
            </p>
          </EmptyState>
        </StateSwap>
      ) : !capture ? (
        <EmptyState icon={<Ear />} title="Nothing heard yet">
          <p>
            {source === "glasses"
              ? "Point at something with the glasses, then hold Space and say what you can."
              : "No glasses? Hold Space and speak into this computer's mic."}
          </p>
        </EmptyState>
      ) : (
        <StateSwap key={capture.run} className="justify-center gap-5">
          {capture.audio ? (
            <Waveform audio={capture.audio} />
          ) : capture.speechText?.trim() ? (
            <div className="flex flex-col gap-1">
              <Label icon={<Keyboard />}>Said (typed in the simulator)</Label>
              <p className="line-clamp-2 text-[1.75rem] leading-tight font-medium">“{capture.speechText}”</p>
            </div>
          ) : null}
          {heardNothing && (
            <div className="flex items-center gap-3">
              <MicOff className="size-8 shrink-0 text-muted-foreground" aria-hidden />
              <div>
                <p className="text-[1.75rem] leading-tight font-semibold">No speech detected</p>
                <p className="text-lg text-muted-foreground">Voca uses the picture and context instead.</p>
              </div>
            </div>
          )}
          {!heardNothing && (
            <div className="flex flex-col gap-1">
              <Label icon={<Ear />}>Heard without context (audio only)</Label>
              {result?.transcript_guess ? (
                <p className="line-clamp-2 animate-in text-[2rem] leading-tight font-semibold fade-in-0 duration-200 ease-out motion-reduce:animate-none">
                  {result.transcript_guess}
                </p>
              ) : phase === "analysing" ? (
                <Skeleton className="h-10 w-2/3" />
              ) : (
                <p className="text-[1.75rem] leading-tight text-muted-foreground">—</p>
              )}
            </div>
          )}
        </StateSwap>
      )}
    </Panel>
  );
}
