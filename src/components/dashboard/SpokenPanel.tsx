import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SessionState } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Panel, StateSwap } from "./Panel";

export function SpokenPanel({
  state,
  needsSound,
  onEnableSound,
  className,
}: {
  state: SessionState;
  needsSound: boolean;
  onEnableSound: () => void;
  className?: string;
}) {
  const speaking = state.phase === "speaking" && !needsSound;
  const action = needsSound ? (
    <Button onClick={onEnableSound} className="h-11 gap-2 px-4 text-lg focus-visible:ring-foreground/40">
      <Volume2 data-icon="inline-start" /> Enable sound
    </Button>
  ) : (
    speaking && <span className="text-lg font-medium">Speaking…</span>
  );
  const Icon = needsSound ? VolumeX : Volume2;
  return (
    <Panel n="⑤" title="Spoken sentence" className={cn("flex-row items-center py-3", className)} bodyClassName="pl-0" action={action}>
      <div className="flex min-h-[4.5rem] items-center gap-5">
        <Icon
          className={cn("size-12 shrink-0", speaking ? "animate-pulse text-foreground motion-reduce:animate-none" : "text-muted-foreground")}
          aria-hidden
        />
        {state.spoken ? (
          <StateSwap key={`${state.run}:${state.spoken.text}`}>
            <p lang="en-SG" aria-live="polite" className="line-clamp-2 text-[4rem] leading-[1.1] font-semibold tracking-tight text-balance">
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
