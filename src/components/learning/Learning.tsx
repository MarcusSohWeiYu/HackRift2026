"use client";

import { useEffect, useState } from "react";
import { Check, CloudUpload, Cpu, FlaskConical, ListChecks, Moon, Play, ShieldCheck, Trash2, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { LearnNight, LearnStatus, LearnStep } from "@/lib/types";

const post = (body: object) => fetch("/api/learn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const STEPS: { id: LearnStep; icon: typeof Moon; title: string; detail: (n: Partial<LearnNight>) => string }[] = [
  { id: "collect", icon: ListChecks, title: "Collect today's Yes clips", detail: (n) => `${n.realClips ?? 0} real${n.simClips ? ` + ${n.simClips} simulated` : ""} confirmed sentences` },
  { id: "filter", icon: ShieldCheck, title: "Keep only clean labels", detail: (n) => (n.kept == null ? "Drop reworded sentences" : `${n.kept} kept, ${(n.realClips ?? 0) + (n.simClips ?? 0) - n.kept} reworded dropped`) },
  { id: "upload", icon: CloudUpload, title: "Send one batch to the cloud GPU", detail: () => "One upload a night, only if opted in" },
  { id: "train", icon: Cpu, title: "Fine-tune tonight's model", detail: () => "Today's model + today's clips (LoRA)" },
  { id: "test", icon: FlaskConical, title: "Test on held-back clips", detail: (n) => (n.newWer == null ? "Old vs new model, same clips" : `Word errors ${n.oldWer}% → ${n.newWer}%`) },
  { id: "decide", icon: Check, title: "Switch only if better", detail: (n) => (n.accepted == null ? "Never gets worse" : n.accepted ? `✓ ${n.model} is live` : "✗ Worse: kept yesterday's model") },
];

export function Learning() {
  const [s, setS] = useState<LearnStatus | null>(null);
  const [now, setNow] = useState(0);
  const running = !!s?.run;
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      const r = await fetch("/api/learn").then((x) => x.json() as Promise<LearnStatus>).catch(() => null);
      if (stop) return;
      if (r) setS(r);
      setNow(Date.now());
    };
    void tick();
    const id = setInterval(tick, running ? 300 : 2000);
    return () => ((stop = true), clearInterval(id));
  }, [running]);
  if (!s) return null;

  const last = s.nights.at(-1);
  const run = s.run;
  const stepIdx = run ? STEPS.findIndex((x) => x.id === run.step) : -1;
  const shown = run?.night ?? last;
  const toMidnight = Math.max(0, new Date(s.nextRunAt).getTime() - now);

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1500px] flex-col gap-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="mr-auto">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Voca learns your voice every night</h1>
          <p className="mt-1 text-lg text-muted-foreground">
            Every Yes is a real example of how you speak. At 12 am, Voca trains on the day&apos;s examples.
          </p>
        </div>
        <div className="text-right">
          <div className="text-sm text-muted-foreground">{s.nights.length ? "Nightly model (simulated)" : "Model in use"}</div>
          <div className="text-2xl font-semibold">{s.model}</div>
        </div>
        <div className="text-right">
          <div className="text-sm text-muted-foreground">Next run</div>
          <div className="text-2xl font-semibold tabular-nums">
            12:00 am · {Math.floor(toMidnight / 3.6e6)}h {Math.floor((toMidnight / 6e4) % 60)}m
          </div>
        </div>
        <button
          className="flex h-16 items-center gap-2 rounded-2xl bg-foreground px-6 text-xl font-semibold text-background disabled:opacity-50"
          onClick={() => void post({ action: "run" })}
          disabled={running}
        >
          <Moon className="size-6" /> {running ? "Training…" : "Skip to 12:00 am"}
        </button>
      </header>
      <p className="rounded-xl bg-amber-100 px-4 py-2 text-amber-900">
        <b>Demo:</b> clips and the opt-in are real. The cloud training run and its test scores are <b>simulated</b>; the curve starts at our
        speech model&apos;s real 49% word errors on unseen speakers.
      </p>

      <div className="grid flex-1 gap-4 lg:grid-cols-[1fr_1.1fr_1.3fr]">
        <Card className="gap-3 px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-2xl font-semibold">Today&apos;s clips</h2>
            <label className="flex items-center gap-2 text-lg">
              <input type="checkbox" className="size-6" checked={s.optIn} onChange={(e) => void post({ action: "opt-in", on: e.target.checked })} />
              Help Voca learn
            </label>
          </div>
          {!s.optIn ? (
            <p className="text-lg text-muted-foreground">Off: nothing is saved. Turn it on, then say Yes to a few sentences.</p>
          ) : s.queue.length === 0 ? (
            <p className="text-lg text-muted-foreground">No confirmed sentences yet today. Each Yes adds one here.</p>
          ) : (
            <ul className="flex flex-col gap-2 overflow-y-auto">
              {s.queue.toReversed().map((c) => (
                <li key={c.id} className="flex items-start gap-3 rounded-xl bg-muted/60 p-3">
                  <button className="flex size-10 shrink-0 items-center justify-center rounded-full bg-background" onClick={() => void new Audio(`/api/learn?clip=${c.id}`).play()} aria-label="Play clip">
                    <Play className="size-5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="text-lg font-medium">“{c.said}”</div>
                    <div className="text-sm text-muted-foreground">heard: {c.heard}</div>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-sm font-medium", c.keep ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground")}>
                    {c.keep ? "train" : "reworded"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {s.queue.length > 0 && (
            <button className="mt-auto flex items-center gap-1 self-start text-muted-foreground underline" onClick={() => void post({ action: "delete" })}>
              <Trash2 className="size-4" /> Delete today&apos;s clips
            </button>
          )}
        </Card>

        <Card className="gap-3 px-5 py-4">
          <h2 className="text-2xl font-semibold">
            {run ? `Night ${run.night.night} · running` : last ? `Night ${last.night} · done` : "Tonight at 12 am"}
          </h2>
          <ol className="flex flex-col gap-2">
            {STEPS.map((st, i) => {
              const done = run ? i < stepIdx : !!last;
              const active = i === stepIdx;
              const Icon = st.icon;
              const bad = !run && st.id === "decide" && last && !last.accepted;
              return (
                <li
                  key={st.id}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border-2 border-transparent p-3 transition-colors",
                    active && "border-primary bg-primary/5",
                    done && !active && "opacity-90",
                    !done && !active && "opacity-45",
                  )}
                >
                  <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full", bad ? "bg-red-100 text-red-700" : done ? "bg-emerald-100 text-emerald-800" : "bg-muted")}>
                    {bad ? <X className="size-6" /> : done ? <Check className="size-6" /> : <Icon className="size-6" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-lg font-semibold">{st.title}</div>
                    <div className="text-muted-foreground">{shown && (done || active) ? st.detail(shown) : st.detail({ realClips: s.queue.length })}</div>
                    {active && (
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${Math.round(run!.progress * 100)}%` }} />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>

        <Card className="gap-3 px-5 py-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-2xl font-semibold">Word errors, night by night</h2>
            {s.nights.length > 0 && !running && (
              <button className="text-sm text-muted-foreground underline" onClick={() => void post({ action: "reset" })}>
                Reset
              </button>
            )}
          </div>
          <p className="text-muted-foreground">Lower is better. Hollow red = worse, rejected.</p>
          <Chart nights={s.nights} />
        </Card>
      </div>
    </div>
  );
}

function Chart({ nights }: { nights: LearnNight[] }) {
  const W = 600, H = 420, L = 48, R = 16, T = 16, B = 40;
  const pts = [{ night: 0, wer: 49, accepted: true }, ...nights.map((n) => ({ night: n.night, wer: n.newWer, accepted: n.accepted }))];
  const maxN = Math.max(7, nights.length);
  const x = (n: number) => L + (n / maxN) * (W - L - R);
  const y = (w: number) => T + ((55 - w) / 55) * (H - T - B);
  // The line follows the model in use: a rejected night keeps yesterday's score.
  let cur = 49;
  const line = pts.map((p) => ((cur = p.accepted ? p.wer : cur), `${x(p.night)},${y(cur)}`)).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Word error rate per night">
      {[0, 10, 20, 30, 40, 50].map((w) => (
        <g key={w}>
          <line x1={L} x2={W - R} y1={y(w)} y2={y(w)} className="stroke-border" />
          <text x={L - 8} y={y(w) + 5} textAnchor="end" className="fill-muted-foreground text-[14px]">
            {w}%
          </text>
        </g>
      ))}
      {Array.from({ length: maxN + 1 }, (_, n) => (
        <text key={n} x={x(n)} y={H - 14} textAnchor="middle" className="fill-muted-foreground text-[14px]">
          {n === 0 ? "start" : n}
        </text>
      ))}
      <polyline points={line} fill="none" className="stroke-foreground" strokeWidth={3} strokeLinejoin="round" />
      {pts.map((p) =>
        p.accepted ? (
          <circle key={p.night} cx={x(p.night)} cy={y(p.wer)} r={6} className="fill-foreground" />
        ) : (
          <circle key={p.night} cx={x(p.night)} cy={y(p.wer)} r={6} fill="none" stroke="#dc2626" strokeWidth={3} />
        ),
      )}
      {pts.length > 1 && (
        <text x={x(pts.at(-1)!.night)} y={y(pts.at(-1)!.wer) - 14} textAnchor="middle" className="fill-foreground text-[18px] font-semibold">
          {pts.at(-1)!.wer}%
        </text>
      )}
    </svg>
  );
}
