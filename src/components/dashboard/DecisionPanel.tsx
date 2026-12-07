import { Check, Eye, Ear, Sparkles, TriangleAlert, User, Volume2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { Candidate, SessionState, TtsStatus, Urgency } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyState, Label, Panel, Skeleton, StateSwap } from "./Panel";

const URGENCY: Record<Exclude<Urgency, "none">, string> = { discomfort: "Discomfort", help: "Needs help" };
/** Streamed fields fade in as they arrive; nothing moves. */
const FILL_IN = "animate-in fade-in-0 duration-200 ease-out motion-reduce:animate-none";

function Fact({ icon, label, value, pending }: { icon: React.ReactNode; label: string; value?: string; pending: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <Label icon={icon}>{label}</Label>
      {value ? (
        <p className={cn("line-clamp-2 text-[1.75rem] leading-tight font-medium text-pretty", FILL_IN)}>{value}</p>
      ) : pending ? (
        <Skeleton className="h-[2.1875rem] w-full" />
      ) : (
        <p className="text-[1.75rem] leading-tight font-medium text-muted-foreground">—</p>
      )}
    </div>
  );
}

/** Patient's-voice audio for this candidate: loading dot, speaker when ready, nothing otherwise. */
function VoiceReady({ status }: { status?: TtsStatus }) {
  if (status === "pending")
    return <span role="img" aria-label="Preparing patient's voice" className="size-2.5 shrink-0 animate-pulse rounded-full bg-muted-foreground/60 motion-reduce:animate-none" />;
  if (status === "ready") return <Volume2 className={cn("size-5 shrink-0 text-muted-foreground", FILL_IN)} aria-label="Patient's voice ready" />;
  return null;
}

function CandidateSkeleton() {
  return (
    <li aria-hidden className="-mx-2 flex flex-col gap-1.5 px-2 py-1">
      <Skeleton className="h-[2.1875rem] w-full" />
      <Skeleton className="h-2.5 w-full" />
    </li>
  );
}

export function DecisionPanel({ state, className }: { state: SessionState; className?: string }) {
  const { phase, result, index, verdict, language: lang, tts } = state;
  const analysing = phase === "analysing";
  const live = phase === "confirming" || phase === "speaking";
  const candidates = result?.candidates ?? [];
  const complete = !analysing && result?.source;

  const action = (
    <>
      {result?.urgency && result.urgency !== "none" && (
        <Badge variant="destructive" className={cn("h-8 gap-1.5 px-3 text-base font-semibold", FILL_IN)}>
          <TriangleAlert data-icon="inline-start" />
          {URGENCY[result.urgency]}
        </Badge>
      )}
      {complete && (
        <Badge variant="outline" className={cn("h-7 px-2.5 text-sm tabular-nums", FILL_IN)}>
          {result.source === "gemini" ? "Gemini" : "Mock"}
          {result.latencyMs !== undefined && ` · ${(result.latencyMs / 1000).toFixed(1)} s`}
        </Badge>
      )}
    </>
  );

  return (
    <Panel n="③" title="How the AI decided" action={action} className={className}>
      {!result && !analysing ? (
        <EmptyState icon={<Sparkles />} title="Waiting for a capture">
          <p>The AI combines what the glasses see, what was said and the wearer&apos;s profile into 3 sentences.</p>
        </EmptyState>
      ) : (
        <StateSwap key={state.run} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] content-start gap-6">
          <div className="flex min-w-0 flex-col gap-3" aria-busy={analysing}>
            <Fact icon={<Eye />} label="Sees" value={result?.detected_object} pending={analysing} />
            <Fact icon={<Ear />} label="Hears" value={result?.transcript_guess} pending={analysing} />
            <Fact icon={<User />} label="Profile hint" value={result?.profile_hint} pending={analysing} />
          </div>
          <ol className="flex min-w-0 flex-col gap-2" aria-label="Candidate sentences" aria-busy={analysing}>
            {[0, 1, 2].map((i) => {
              const c: Partial<Candidate> | undefined = candidates[i];
              const text = lang === "zh" ? c?.text_zh || c?.text : c?.text;
              if (!text) return analysing ? <CandidateSkeleton key={i} /> : null;
              const current = live && i === index;
              const rejected = live && i < index;
              const confirmed = current && verdict === "yes";
              const pct = typeof c.confidence === "number" ? Math.round(c.confidence * 100) : null;
              return (
                <li
                  key={i}
                  aria-current={current || undefined}
                  className={cn(
                    "-mx-2 flex flex-col gap-1.5 rounded-lg px-2 py-1 transition-colors duration-200",
                    FILL_IN,
                    current && "bg-muted",
                    confirmed && "bg-green-50",
                    rejected && "text-muted-foreground",
                  )}
                >
                  <div className="flex items-start gap-2">
                    <span className="shrink-0 self-start text-2xl leading-tight" aria-hidden>
                      {c.icon}
                    </span>
                    <p className={cn("line-clamp-2 min-w-0 flex-1 text-[1.75rem] leading-tight", current ? "font-semibold" : "font-medium", rejected && "line-through decoration-2")}>
                      {text}
                    </p>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      {confirmed ? (
                        <Check className="size-7 text-green-700" aria-label="Confirmed" />
                      ) : (
                        pct !== null && <span className="text-xl font-semibold tabular-nums">{pct}%</span>
                      )}
                      <VoiceReady status={tts[i]} />
                    </span>
                  </div>
                  <Progress
                    value={pct ?? 0}
                    aria-label={pct !== null ? `Confidence ${pct}%` : "Confidence pending"}
                    className="[&_[data-slot=progress-track]]:h-2.5 [&_[data-slot=progress-track]]:bg-foreground/10"
                  />
                </li>
              );
            })}
          </ol>
        </StateSwap>
      )}
    </Panel>
  );
}
