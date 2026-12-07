"use client";

import { TriangleAlert, CircleDot, Ear, LoaderCircle, MessageCircleQuestionMark, Unplug, Volume2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { PipelineState } from "@/lib/types";
import { cn } from "@/lib/utils";

export type AppStatus = { state: PipelineState; text?: string; t: number };

const LOOK: Record<PipelineState, { label: string; hint: string; icon: LucideIcon; led: string; spin?: boolean }> = {
  idle: { label: "Ready", hint: "Waiting for a capture.", icon: CircleDot, led: "bg-muted-foreground" },
  capturing: { label: "Listening", hint: "The app is taking a capture.", icon: Ear, led: "bg-sky-500" },
  analysing: { label: "Thinking", hint: "The app is interpreting the frame and speech.", icon: LoaderCircle, led: "bg-amber-500", spin: true },
  confirming: { label: "Nod yes, shake no", hint: "A candidate sentence is waiting for an answer.", icon: MessageCircleQuestionMark, led: "bg-blue-600" },
  speaking: { label: "Speaking", hint: "The confirmed sentence is being spoken aloud.", icon: Volume2, led: "bg-emerald-500" },
  error: { label: "Error", hint: "The app reported a problem.", icon: TriangleAlert, led: "bg-destructive" },
};

/** The glasses' earpiece / LED: the last "status" command from the app. */
export function EarpieceStatus({ status, connected }: { status: AppStatus | null; connected: boolean }) {
  const look = status ? LOOK[status.state] : null;
  const Icon = look?.icon ?? Unplug;
  return (
    <section
      aria-live="polite"
      aria-label="Earpiece"
      className={cn(
        "flex items-center gap-4 rounded-xl border p-4 transition-colors duration-200",
        status?.state === "error" ? "border-destructive/40 bg-destructive/5" : "bg-muted/40",
      )}
    >
      <span className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-background ring-1 ring-foreground/10">
        <Icon className={cn("size-5", look?.spin && "animate-spin", !look && "text-muted-foreground")} aria-hidden />
        <span
          className={cn(
            "absolute -top-0.5 -right-0.5 size-3 rounded-full ring-2 ring-background transition-colors duration-200",
            look?.led ?? "bg-muted-foreground/40",
          )}
        />
      </span>
      <div className="min-w-0">
        <p className="text-lg leading-tight font-semibold">{look ? look.label : "No status from the app"}</p>
        <p className="mt-0.5 text-sm text-pretty text-muted-foreground">
          {status
            ? status.text || look?.hint
            : connected
              ? "The dashboard is connected but hasn't sent a pipeline state yet."
              : "Open the dashboard in another tab of this browser. Its pipeline state shows here."}
        </p>
      </div>
    </section>
  );
}
