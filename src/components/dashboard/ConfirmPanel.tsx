import { ArrowDownUp, ArrowLeftRight, Check, CircleAlert, Mic, Pointer, RotateCcw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import type { DashState } from "@/lib/state";
import type { Lang } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyState, Panel, Skeleton, StateSwap } from "./Panel";

const BIG_BUTTON = "h-14 gap-2 px-6 text-xl focus-visible:ring-foreground/40 [&_svg:not([class*='size-'])]:size-6";

export function ConfirmPanel({
  state,
  lang,
  canCapture,
  onYes,
  onNo,
  onRetry,
  onCapture,
  className,
}: {
  state: DashState;
  lang: Lang;
  canCapture: boolean;
  onYes: () => void;
  onNo: () => void;
  onRetry: () => void;
  onCapture: () => void;
  className?: string;
}) {
  const { phase, result, index, verdict } = state;
  const total = Math.min(3, result?.candidates.length ?? 0);
  const c = result?.candidates[index];
  const showCandidate = c && (phase === "confirming" || phase === "speaking");

  return (
    <Panel
      n="④"
      title="Confirmation"
      className={className}
      action={
        showCandidate && (
          <Badge variant="outline" className="h-8 px-3 text-lg font-semibold tabular-nums" aria-label={`Candidate ${index + 1} of ${total}`}>
            {index + 1}/{total}
          </Badge>
        )
      }
    >
      {showCandidate ? (
        <StateSwap key={`${state.run}:${index}`} className="gap-4">
          <div className="flex min-h-0 flex-1 items-center gap-4">
            <span className="shrink-0 text-6xl leading-none" aria-hidden>
              {c.icon}
            </span>
            <div className="min-w-0">
              <p className="line-clamp-3 text-[2.5rem] [@media(max-height:1000px)]:line-clamp-2 leading-[1.1] font-semibold tracking-tight text-balance">{lang === "zh" ? c.text_zh : c.text}</p>
              <p className="mt-1 line-clamp-1 text-[1.75rem] leading-tight text-muted-foreground">{lang === "zh" ? c.text : c.text_zh}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div aria-live="assertive" className="text-[1.75rem] leading-tight font-semibold">
              {verdict === "yes" || phase === "speaking" ? (
                <span className="inline-flex items-center gap-2 rounded-lg bg-green-50 px-3 py-1 text-green-800 ring-1 ring-green-700/25">
                  <Check className="size-8" aria-hidden /> YES
                </span>
              ) : verdict === "no" ? (
                <span className="inline-flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-1 text-destructive ring-1 ring-destructive/25">
                  <X className="size-8" aria-hidden /> NO
                </span>
              ) : (
                <span className="flex flex-col">
                  <span>Waiting for nod…</span>
                  <span className="flex items-center gap-4 text-base font-medium text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <ArrowDownUp className="size-4" aria-hidden /> nod = yes
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ArrowLeftRight className="size-4" aria-hidden /> shake = next
                    </span>
                  </span>
                </span>
              )}
            </div>
            <div className="flex gap-3">
              <Button className={BIG_BUTTON} onClick={onYes} disabled={phase !== "confirming" || !!verdict}>
                <Check /> Yes <Kbd className="ml-1 bg-primary-foreground/20 text-primary-foreground">Y</Kbd>
              </Button>
              <Button variant="outline" className={BIG_BUTTON} onClick={onNo} disabled={phase !== "confirming" || !!verdict}>
                <X /> No <Kbd className="ml-1">N</Kbd>
              </Button>
            </div>
          </div>
        </StateSwap>
      ) : phase === "analysing" ? (
        <div className="flex flex-1 items-center gap-4" aria-label="Thinking">
          <Skeleton className="size-16 shrink-0 rounded-xl" />
          <div className="flex flex-1 flex-col gap-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-2/3" />
          </div>
        </div>
      ) : phase === "error" ? (
        <StateSwap>
          <EmptyState icon={<CircleAlert className="text-destructive" />} title="Sorry, try again.">
            <p>{state.error ?? "Something went wrong."}</p>
            <Button className={cn(BIG_BUTTON, "mt-3")} onClick={onRetry}>
              <RotateCcw /> Retry
            </Button>
          </EmptyState>
        </StateSwap>
      ) : phase === "capturing" ? (
        <StateSwap>
          <EmptyState icon={<Mic />} title="Listening…">
            <p>Candidates appear here once the AI has an answer.</p>
          </EmptyState>
        </StateSwap>
      ) : state.exhausted ? (
        <StateSwap>
          <EmptyState icon={<RotateCcw />} title="None of these. Try again.">
            <p>Point again and say it another way.</p>
            <Button className={cn(BIG_BUTTON, "mt-3")} onClick={onCapture} disabled={!canCapture}>
              <Mic /> Try again <Kbd className="ml-1 bg-primary-foreground/20 text-primary-foreground">Space</Kbd>
            </Button>
          </EmptyState>
        </StateSwap>
      ) : (
        <EmptyState icon={<Pointer />} title="Point at something and press Space">
          <p>Voca shows one sentence at a time. Nod to say it, shake for the next one.</p>
        </EmptyState>
      )}
    </Panel>
  );
}
