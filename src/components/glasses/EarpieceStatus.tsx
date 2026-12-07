"use client";

import { TriangleAlert, CircleDot, Ear, LoaderCircle, MessageCircleQuestionMark, RotateCcw, Unplug, Volume2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { SessionState } from "@/lib/types";
import { cn } from "@/lib/utils";

export type ServerLink = "connecting" | "open" | "reconnecting";

type Look = { label: string; hint: string; icon: LucideIcon; led: string; spin?: boolean; alert?: boolean };

/** What the earpiece would say for the server's session state. */
function lookFor(s: SessionState): Look {
  const c = s.result?.candidates?.[s.index];
  const said = c && (s.language === "zh" ? c.text_zh || c.text : c.text);
  switch (s.phase) {
    case "idle":
      return { label: "Ready", hint: "Tap the temple to capture.", icon: CircleDot, led: "bg-muted-foreground" };
    case "capturing":
      return { label: "Listening…", hint: "Taking a capture.", icon: Ear, led: "bg-sky-500" };
    case "analysing":
      return { label: "Thinking…", hint: "Interpreting the frame and speech.", icon: LoaderCircle, led: "bg-amber-500", spin: true };
    case "confirming":
      return s.exhausted || !said
        ? { label: "Try again", hint: "No sentence left to offer. Tap to capture again.", icon: RotateCcw, led: "bg-amber-500" }
        : { label: `Nod to say: “${said}”`, hint: "Shake for the next suggestion.", icon: MessageCircleQuestionMark, led: "bg-blue-600" };
    case "speaking":
      return { label: "Speaking", hint: s.spoken?.text ?? "Saying the confirmed sentence.", icon: Volume2, led: "bg-emerald-500" };
    case "error":
      return { label: "Error", hint: s.error ?? "The server reported a problem.", icon: TriangleAlert, led: "bg-destructive", alert: true };
  }
}

/** The glasses' earpiece / LED, driven by the server's `state` events. */
export function EarpieceStatus({ state, link }: { state: SessionState | null; link: ServerLink }) {
  const look = state && link === "open" ? lookFor(state) : null;
  const Icon = look?.icon ?? Unplug;
  return (
    <section
      aria-live="polite"
      aria-label="Earpiece"
      className={cn(
        "flex items-center gap-4 rounded-xl border p-4 transition-colors duration-200",
        look?.alert ? "border-destructive/40 bg-destructive/5" : "bg-muted/40",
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
        <p className="text-lg leading-tight font-semibold text-balance">{look ? look.label : "No status from the server"}</p>
        <p className="mt-0.5 text-sm text-pretty text-muted-foreground">
          {look
            ? look.hint
            : link === "open"
              ? "Connected. Waiting for the first pipeline state."
              : "Start the Voca server (npm run dev or npm start). Its pipeline state shows here."}
        </p>
      </div>
    </section>
  );
}
