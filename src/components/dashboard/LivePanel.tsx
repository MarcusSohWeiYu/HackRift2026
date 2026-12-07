import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CircleDot, ExternalLink, Glasses } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { TracePoint } from "@/hooks/useSession";
import type { GlassesInfo, Motion } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyState, Panel, Skeleton } from "./Panel";

const ARROWS = { up: ArrowUp, down: ArrowDown, left: ArrowLeft, right: ArrowRight, still: CircleDot };
const LABELS = { up: "Head up", down: "Head down", left: "Head left", right: "Head right", still: "Head still" };

export function ConnectionBadge({ connected, device }: { connected: boolean; device: GlassesInfo | null }) {
  return (
    <Badge
      variant="outline"
      className={cn("h-8 gap-2 px-3 text-base", connected ? "border-green-600/40 text-green-800" : "text-muted-foreground")}
    >
      <span aria-hidden className={cn("size-2.5 rounded-full", connected ? "bg-green-600" : "bg-muted-foreground/50")} />
      {connected ? (device?.name ?? "Glasses connected") : "Not connected"}
      {connected && device?.simulated && <span className="font-normal text-green-800/80">(simulator)</span>}
    </Badge>
  );
}

function MotionTrace({ trace }: { trace: TracePoint[] }) {
  const last = trace[trace.length - 1];
  const clamp = (v: number) => Math.max(-38, Math.min(38, v));
  const points = last ? trace.map((p) => `${clamp(p.x - last.x)},${clamp(p.y - last.y)}`).join(" ") : "";
  return (
    <svg viewBox="-40 -40 80 80" className="size-12" aria-hidden>
      <circle r="38" className="fill-none stroke-foreground/15" strokeWidth="1" />
      {points && <polyline points={points} className="fill-none stroke-foreground/70" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
      <circle r="3.5" className="fill-foreground" />
    </svg>
  );
}

export function LivePanel({
  connected,
  device,
  frame,
  frozen,
  motion,
  trace,
  className,
}: {
  connected: boolean;
  device: GlassesInfo | null;
  /** base64 JPEG: live preview, or the captured frame (with pointing marker) when `frozen`. */
  frame: string | null;
  frozen: boolean;
  motion: Motion;
  trace: TracePoint[];
  className?: string;
}) {
  const Arrow = ARROWS[motion.direction];
  return (
    <Panel n="①" title="Live glasses view" action={<ConnectionBadge connected={connected} device={device} />} className={className}>
      {!connected ? (
        <EmptyState icon={<Glasses />} title="No glasses connected">
          <p>
            Open <code>/glasses</code> on a phone (the glasses simulator, link from <code>npm run phone</code>) or here to
            use this laptop&apos;s webcam. No camera? Use the test bench, or hold Space to speak into this computer&apos;s mic.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <a href="/glasses" target="_blank" rel="noopener" className={cn(buttonVariants({ variant: "outline" }), "h-11 px-4 text-lg")}>
              <ExternalLink data-icon="inline-start" />
              Use webcam
            </a>
            <a href="/glasses/test" target="_blank" rel="noopener" className={cn(buttonVariants({ variant: "outline" }), "h-11 px-4 text-lg")}>
              <ExternalLink data-icon="inline-start" />
              Test bench
            </a>
          </div>
        </EmptyState>
      ) : (
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg bg-neutral-900">
          {frame ? (
            // eslint-disable-next-line @next/next/no-img-element -- live base64 frames, next/image adds nothing here
            <img
              src={`data:image/jpeg;base64,${frame}`}
              alt={frozen ? "Captured frame with the pointing marker" : "Live view from the glasses"}
              className="absolute inset-0 size-full object-contain"
            />
          ) : (
            <Skeleton className="absolute inset-0 rounded-none bg-neutral-800" />
          )}
          <Badge className="absolute top-3 left-3 h-7 px-2.5 text-sm">{frozen ? "Captured" : "Live"}</Badge>
          <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-background/95 py-1 pr-3 pl-1 shadow-md">
            <MotionTrace trace={trace} />
            <Arrow className={cn("size-7 transition-transform duration-150", motion.direction === "still" && "text-muted-foreground")} aria-hidden />
            <span className="text-lg font-semibold" aria-live="polite">
              {LABELS[motion.direction]}
            </span>
          </div>
        </div>
      )}
    </Panel>
  );
}
