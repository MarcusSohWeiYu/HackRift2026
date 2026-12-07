import { Check, Eye, Ear, Sparkles, TriangleAlert, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { InterpretResult, Lang, PipelineState, Urgency } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyState, Label, Panel, Skeleton, StateSwap } from "./Panel";

const URGENCY: Record<Exclude<Urgency, "none">, string> = { discomfort: "Discomfort", help: "Needs help" };

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <Label icon={icon}>{label}</Label>
      <p className="line-clamp-2 text-[1.75rem] leading-tight font-medium text-pretty">{value || "—"}</p>
    </div>
  );
}

export function DecisionPanel({
  phase,
  result,
  index,
  verdict,
  lang,
  className,
}: {
  phase: PipelineState;
  result: InterpretResult | null;
  index: number;
  verdict: "yes" | "no" | null;
  lang: Lang;
  className?: string;
}) {
  const live = phase === "confirming" || phase === "speaking";
  const action = result && phase !== "analysing" && (
    <>
      {result.urgency !== "none" && (
        <Badge variant="destructive" className="h-8 gap-1.5 px-3 text-base font-semibold">
          <TriangleAlert data-icon="inline-start" />
          {URGENCY[result.urgency]}
        </Badge>
      )}
      <Badge variant="outline" className="h-7 px-2.5 text-sm tabular-nums">
        {result.source === "gemini" ? "Gemini" : result.source === "mock" ? "Mock" : "AI"}
        {result.latencyMs !== undefined && ` · ${(result.latencyMs / 1000).toFixed(1)} s`}
      </Badge>
    </>
  );

  return (
    <Panel n="③" title="How the AI decided" action={action} className={className}>
      {phase === "analysing" ? (
        <div className="grid flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-6" aria-label="Thinking">
          <div className="flex flex-col gap-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex flex-col gap-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-8 w-full" />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex flex-col gap-2">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-2.5 w-full" />
              </div>
            ))}
          </div>
        </div>
      ) : !result ? (
        <EmptyState icon={<Sparkles />} title="Waiting for a capture">
          <p>The AI combines what the glasses see, what was said and the wearer&apos;s profile into 3 sentences.</p>
        </EmptyState>
      ) : (
        <StateSwap className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] content-start gap-6">
          <div className="flex min-w-0 flex-col gap-3">
            <Fact icon={<Eye />} label="Sees" value={result.detected_object} />
            <Fact icon={<Ear />} label="Hears" value={result.transcript_guess} />
            <Fact icon={<User />} label="Profile hint" value={result.profile_hint} />
          </div>
          <ol className="flex min-w-0 flex-col gap-2" aria-label="Candidate sentences">
            {result.candidates.slice(0, 3).map((c, i) => {
              const current = live && i === index;
              const rejected = live && i < index;
              const confirmed = current && verdict === "yes";
              const pct = Math.round(c.confidence * 100);
              return (
                <li
                  key={i}
                  aria-current={current || undefined}
                  className={cn(
                    "-mx-2 flex flex-col gap-1.5 rounded-lg px-2 py-1 transition-colors duration-200",
                    current && "bg-muted",
                    confirmed && "bg-green-50",
                    rejected && "text-muted-foreground",
                  )}
                >
                  <div className="flex items-start gap-2">
                    <span className="shrink-0 text-2xl leading-tight" aria-hidden>
                      {c.icon}
                    </span>
                    <p className={cn("line-clamp-2 min-w-0 flex-1 text-[1.75rem] leading-tight", current ? "font-semibold" : "font-medium", rejected && "line-through decoration-2")}>
                      {lang === "zh" ? c.text_zh : c.text}
                    </p>
                    {confirmed ? (
                      <Check className="size-7 shrink-0 text-green-700" aria-label="Confirmed" />
                    ) : (
                      <span className="shrink-0 text-xl font-semibold tabular-nums">{pct}%</span>
                    )}
                  </div>
                  <Progress
                    value={pct}
                    aria-label={`Confidence ${pct}%`}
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
