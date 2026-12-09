import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** One of the 5 dashboard panels. `n` is the step order (①–⑤), which is meaningful to the audience. */
export function Panel({
  n,
  title,
  action,
  active,
  className,
  bodyClassName,
  children,
}: {
  n: string;
  title: string;
  action?: ReactNode;
  /** The pipeline step happening now: a thick ring so the audience knows where to look. */
  active?: boolean;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <Card
      data-active={active || undefined}
      className={cn("min-h-0 gap-3 py-4 text-base ring-foreground/15 transition-shadow duration-200", active && "ring-4 ring-primary", className)}
    >
      <div className="flex min-h-8 items-center justify-between gap-3 px-5">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          <span className={cn("mr-1.5", active ? "text-foreground" : "text-muted-foreground")} aria-hidden>
            {n}
          </span>
          {title}
        </h2>
        {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </div>
      <div className={cn("flex min-h-0 flex-1 flex-col px-5", bodyClassName)}>{children}</div>
    </Card>
  );
}

/** Content that swaps with the pipeline state: a short fade, nothing more. */
export function StateSwap({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col animate-in fade-in-0 duration-200 ease-out motion-reduce:animate-none", className)}>
      {children}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-muted motion-reduce:animate-none", className)} />;
}

/** Small field label (labels may be < 28px). */
export function Label({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 text-lg font-medium text-muted-foreground [&_svg]:size-5">
      {icon}
      {children}
    </div>
  );
}

/** Empty / instruction state: a heading-sized line that tells you what to do next. */
export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-start justify-center gap-2">
      {icon && <div className="text-muted-foreground [&_svg]:size-8">{icon}</div>}
      <p className="text-[1.75rem] leading-tight font-semibold text-balance">{title}</p>
      {children && <div className="text-lg text-muted-foreground text-pretty">{children}</div>}
    </div>
  );
}
