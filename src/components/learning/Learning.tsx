"use client";

import { useEffect, useState } from "react";
import { Check, CloudUpload, FlaskConical, ListChecks, Moon, Play, Send, ShieldCheck, Trash2, UserRound, Users, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { LearnModel, LearnNight, LearnStatus, LearnStep, LearnUser } from "@/lib/types";

const post = (body: object) => fetch("/api/learn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

type N = Partial<LearnNight>;
const sum = (n: N, f: (u: NonNullable<N["users"]>[number]) => number) => (n.users ?? []).reduce((a, u) => a + f(u), 0);
const STEPS: { id: LearnStep; icon: typeof Moon; title: string; idle: string; detail: (n: N) => string }[] = [
  { id: "collect", icon: ListChecks, title: "Collect everyone's Yes clips", idle: "From each person who shares", detail: (n) => `${n.users?.filter((u) => u.real + u.sim).length} people · ${sum(n, (u) => u.real + u.sim)} clips (${sum(n, (u) => u.real)} real)` },
  { id: "filter", icon: ShieldCheck, title: "Keep only clean labels", idle: "Drop reworded sentences", detail: (n) => `${sum(n, (u) => u.kept)} kept, ${sum(n, (u) => u.real + u.sim - u.kept)} reworded dropped` },
  { id: "upload", icon: CloudUpload, title: "One batch to the cloud GPU", idle: "One upload a night", detail: () => "Sent together at 12 am" },
  { id: "community", icon: Users, title: "Train the community model", idle: "Everyone's clips → better for all", detail: (n) => (n.community ? `${n.community.accepted ? "✓" : "✗ worse, kept old:"} ${n.community.oldWer}% → ${n.community.newWer}% (you)` : "Training…") },
  { id: "personal", icon: UserRound, title: "Tailor a model per person", idle: "Only people with 50+ new clips", detail: (n) => { const p = (n.users ?? []).filter((u) => u.personal); return `${p.length} retrained (50+ new clips) · ${p.filter((u) => !u.personal!.accepted).length} worse, kept old · ${(n.users?.length ?? 0) - p.length} unchanged`; } },
  { id: "test", icon: FlaskConical, title: "Test on held-back clips", idle: "Switch only if better", detail: () => "Each model vs the one it replaces" },
  { id: "distribute", icon: Send, title: "Send to everyone", idle: "Except people who pinned a model", detail: (n) => `${n.users?.filter((u) => !u.inUse.pinned).length} updated · ${n.users?.filter((u) => u.inUse.pinned).length} pinned, not changed` },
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
  const you = s.users.find((u) => u.id === "you")!;
  const modelOf = (id: string) => s.models.find((m) => m.id === id);

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1600px] flex-col gap-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-72 flex-1">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Voca learns every night, from everyone</h1>
          <p className="mt-1 text-lg text-muted-foreground">Every Yes is a real example. At 12 am, everyone&apos;s examples train one shared model, and personal models for those who use one.</p>
        </div>
        <div className="text-right">
          <div className="text-sm text-muted-foreground">Next run</div>
          <div className="text-2xl font-semibold whitespace-nowrap tabular-nums">
            12:00 am · {Math.floor(toMidnight / 3.6e6)}h {Math.floor((toMidnight / 6e4) % 60)}m
          </div>
        </div>
        <button
          className="flex h-16 items-center gap-2 rounded-2xl bg-foreground px-6 text-xl font-semibold whitespace-nowrap text-background disabled:opacity-50"
          onClick={() => void post({ action: "run" })}
          disabled={running}
        >
          <Moon className="size-6" /> {running ? "Training…" : "Skip to 12:00 am"}
        </button>
      </header>
      <p className="rounded-xl bg-amber-100 px-4 py-2 text-amber-900">
        <b>Demo:</b> &quot;You&quot; and your clips are real. The other 4 people, the cloud training and all word-error scores are <b>simulated</b>; you start at our
        speech model&apos;s real 49% word errors on unseen speakers. Voca itself keeps using r2_general.
      </p>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr_1.15fr]">
        <Card className="gap-3 px-5 py-4">
          <h2 className="text-2xl font-semibold">People and their model</h2>
          <ul className="flex flex-col gap-2">
            {s.users.map((u) => {
              const use = last?.users.find((x) => x.user === u.id)?.inUse ?? { model: "r2_general", wer: u.baseWer, pinned: false };
              const today = u.id === "you" ? s.queue.length : null;
              return (
                <li key={u.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl p-3", u.id === "you" ? "bg-primary/10" : "bg-muted/60")}>
                  <div className="w-20">
                    <div className="text-lg font-semibold">{u.name}</div>
                    <div className="text-xs text-muted-foreground">{u.simulated ? "simulated" : `real · ${today} clip${today === 1 ? "" : "s"} today`}</div>
                  </div>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" className="size-6" checked={u.share} disabled={running} onChange={(e) => void post({ action: "user", user: u.id, share: e.target.checked })} />
                    Share
                  </label>
                  <select
                    className="h-11 min-w-0 flex-1 rounded-lg border bg-background px-2 text-base"
                    value={u.choice}
                    disabled={running}
                    onChange={(e) => void post({ action: "user", user: u.id, choice: e.target.value })}
                    aria-label={`${u.name}'s model`}
                  >
                    <option value="personal">Newest personal (updates nightly)</option>
                    <option value="community">Newest community (updates nightly)</option>
                    <optgroup label="Keep one model (pinned)">
                      {usable(s.models, u).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label} · {m.wer[u.id]}%
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <div className="w-full text-sm text-muted-foreground">
                    Using <b className="text-foreground">{modelOf(use.model)?.label ?? use.model}</b>
                    {use.pinned && " 📌"} · <b className="text-foreground">{use.wer}%</b>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-muted-foreground">Share off: nothing is sent; they still get the community model. Pinned: never changed at night.</p>
        </Card>

        <Card className="gap-3 px-5 py-4">
          <h2 className="text-2xl font-semibold">
            {run ? `Night ${run.night.night ?? s.nights.length + 1} · running` : last ? `Night ${last.night} · ${new Date(last.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · done` : "Tonight at 12 am"}
          </h2>
          <ol className="flex flex-col gap-1.5">
            {STEPS.map((st, i) => {
              const done = run ? i < stepIdx : !!last;
              const active = i === stepIdx;
              const Icon = st.icon;
              const bad = !active && done && st.id === "community" && shown?.community && !shown.community.accepted;
              return (
                <li key={st.id} className={cn("flex items-center gap-3 rounded-xl border-2 border-transparent p-2.5", active && "border-primary bg-primary/5", !done && !active && "opacity-45")}>
                  <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", bad ? "bg-red-100 text-red-700" : done ? "bg-emerald-100 text-emerald-800" : "bg-muted")}>
                    {bad ? <X className="size-5" /> : done ? <Check className="size-5" /> : <Icon className="size-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-lg leading-tight font-semibold">{st.title}</div>
                    <div className="text-muted-foreground">{shown && (done || (active && st.id !== "community" && st.id !== "personal")) ? st.detail(shown) : st.idle}</div>
                    {active && (
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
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
            <h2 className="text-2xl font-semibold">Word errors of the model each person uses</h2>
            {s.nights.length > 0 && !running && (
              <button className="shrink-0 text-sm text-muted-foreground underline" onClick={() => void post({ action: "reset" })}>
                Reset
              </button>
            )}
          </div>
          <p className="text-muted-foreground">Lower is better. A flat line: pinned, or a worse model was rejected.</p>
          <Chart users={s.users} nights={s.nights} />
        </Card>
      </div>

      {you.share && (
        <Card className="gap-3 px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-2xl font-semibold">Your clips today (real)</h2>
            {s.queue.length > 0 && (
              <button className="flex items-center gap-1 text-muted-foreground underline" onClick={() => void post({ action: "delete" })}>
                <Trash2 className="size-4" /> Delete today&apos;s clips
              </button>
            )}
          </div>
          {s.queue.length === 0 ? (
            <p className="text-lg text-muted-foreground">None yet. Each Yes on the phone adds one here.</p>
          ) : (
            <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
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
        </Card>
      )}
    </div>
  );
}

/** Models a user may pin: accepted shared ones, and their own personal ones. */
const usable = (models: LearnModel[], u: LearnUser) => models.filter((m) => m.accepted && (m.kind !== "personal" || m.owner === u.id));

function Chart({ users, nights }: { users: LearnUser[]; nights: LearnNight[] }) {
  const W = 600, H = 420, L = 48, R = 64, T = 16, B = 36;
  const maxN = Math.max(7, nights.length);
  const x = (n: number) => L + (n / maxN) * (W - L - R);
  const y = (w: number) => T + ((70 - w) / 70) * (H - T - B);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Word errors per person, night by night">
      {[0, 10, 20, 30, 40, 50, 60, 70].map((w) => (
        <g key={w}>
          <line x1={L} x2={W - R} y1={y(w)} y2={y(w)} className="stroke-border" />
          <text x={L - 8} y={y(w) + 5} textAnchor="end" className="fill-muted-foreground text-[13px]">
            {w}%
          </text>
        </g>
      ))}
      {Array.from({ length: maxN + 1 }, (_, n) => (
        <text key={n} x={x(n)} y={H - 10} textAnchor="middle" className="fill-muted-foreground text-[13px]">
          {n === 0 ? "start" : n}
        </text>
      ))}
      {users.toSorted((a) => (a.id === "you" ? 1 : -1)).map((u) => {
        const pts = [u.baseWer, ...nights.map((n) => n.users.find((x) => x.user === u.id)?.inUse.wer ?? u.baseWer)];
        const me = u.id === "you";
        const end = pts.at(-1)!;
        return (
          <g key={u.id} className={me ? "stroke-primary fill-primary" : "stroke-muted-foreground/60 fill-muted-foreground"}>
            <polyline points={pts.map((w, i) => `${x(i)},${y(w)}`).join(" ")} fill="none" strokeWidth={me ? 4 : 2} strokeLinejoin="round" />
            {pts.map((w, i) => (
              <circle key={i} cx={x(i)} cy={y(w)} r={me ? 5 : 3} stroke="none" />
            ))}
            <text x={x(pts.length - 1) + 8} y={y(end) + 5} stroke="none" className={cn("text-[14px]", me && "font-semibold")}>
              {u.name} {end}%
            </text>
          </g>
        );
      })}
    </svg>
  );
}
