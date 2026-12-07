import { Volume2 } from "lucide-react";
import type { DashState } from "@/lib/state";
import { cn } from "@/lib/utils";
import { Panel, StateSwap } from "./Panel";

export function SpokenPanel({ state, className }: { state: DashState; className?: string }) {
  const speaking = state.phase === "speaking";
  return (
    <Panel n="⑤" title="Spoken sentence" className={cn("flex-row items-center py-3", className)} bodyClassName="pl-0" action={speaking && <span className="text-lg font-medium">Speaking…</span>}>
      <div className="flex min-h-[4.5rem] items-center gap-5">
        <Volume2
          className={cn("size-12 shrink-0", speaking ? "animate-pulse text-foreground motion-reduce:animate-none" : "text-muted-foreground")}
          aria-hidden
        />
        {state.spoken ? (
          <StateSwap key={`${state.run}:${state.spoken.text}`}>
            <p lang={state.spoken.lang === "zh" ? "zh-CN" : "en-SG"} aria-live="polite" className="line-clamp-2 text-[4rem] leading-[1.1] font-semibold tracking-tight text-balance">
              {state.spoken.text}
            </p>
          </StateSwap>
        ) : (
          <p className="text-[1.75rem] text-muted-foreground">The confirmed sentence is spoken aloud and shown here.</p>
        )}
      </div>
    </Panel>
  );
}
