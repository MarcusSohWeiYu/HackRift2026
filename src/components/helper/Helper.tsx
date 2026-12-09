"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { HelperTurn, Patient, PatientsBody, PatientsFile } from "@/lib/types";
import { cn } from "@/lib/utils";

type Data = PatientsFile & { turns: HelperTurn[] };
const POLL_MS = 3000;
const PICK_KEY = "voca-helper-patient";

async function post(body: PatientsBody) {
  const res = await fetch("/api/patients", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `Server error ${res.status}`);
}

/**
 * The helper's (carer's) own page: pick one of the people they look after, fix what Voca got wrong
 * (saved as "sounds like -> means", used on the next turn), and edit their profile.
 */
export function Helper() {
  const [data, setData] = useState<Data | null>(null);
  // The first render is "Loading…" until data arrives, so reading localStorage here can't mismatch hydration.
  const [picked, setPicked] = useState(() => {
    try {
      return localStorage.getItem(PICK_KEY) ?? "";
    } catch {
      return "";
    }
  });

  const load = async () => {
    try {
      const res = await fetch("/api/patients");
      if (res.ok) setData(await res.json());
    } catch {}
  };
  useEffect(() => {
    const first = setTimeout(load, 0);
    const id = setInterval(load, POLL_MS);
    return () => (clearTimeout(first), clearInterval(id));
  }, []);

  const pick = (id: string) => {
    setPicked(id);
    try {
      localStorage.setItem(PICK_KEY, id);
    } catch {}
  };
  const run = async (body: PatientsBody, done: string) => {
    try {
      await post(body);
      toast.success(done);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  if (!data) return <p className="p-6 text-center text-muted-foreground">Loading…</p>;
  const p = data.patients.find((x) => x.id === picked) ?? data.patients.find((x) => x.id === data.active) ?? data.patients[0];
  const save = (patient: Patient, done: string) => run({ action: "save", patient }, done);
  const fix = (heard: string, meant: string) =>
    save({ ...p, knownSubstitutions: { ...p.knownSubstitutions, [heard]: meant } }, `Saved. Next time "${heard}" means "${meant}".`);

  const addPatient = () => {
    const name = window.prompt("Name of the person you help")?.trim();
    if (!name) return;
    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "patient";
    let id = base;
    for (let n = 2; data.patients.some((x) => x.id === id); n++) id = `${base}-${n}`;
    const patient: Patient = { id, name: name.slice(0, 60), outputLanguage: "en", inputLanguages: ["en"], usualOrders: [], commonNeeds: [], knownSubstitutions: {}, notes: "" };
    void save(patient, `Added ${patient.name}`).then(() => pick(id));
  };

  const live = p.id === data.active;
  const turns = data.turns.filter((t) => t.patientId === p.id).reverse();
  const subs = Object.entries(p.knownSubstitutions);

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col gap-6 bg-background p-4">
      <header className="flex flex-wrap items-center gap-2">
        <span className="mr-auto font-semibold">Voca helper</span>
        <label htmlFor="patient" className="sr-only">
          Person
        </label>
        <select id="patient" value={p.id} onChange={(e) => pick(e.target.value)} className="h-10 rounded-lg border bg-background px-2 text-base">
          {data.patients.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
              {x.id === data.active ? " (using Voca)" : ""}
            </option>
          ))}
        </select>
        <button className="flex h-10 items-center gap-1 rounded-lg bg-muted px-3 font-medium" onClick={addPatient}>
          <Plus className="size-4" /> Add person
        </button>
      </header>

      <div className={cn("flex items-center justify-between gap-3 rounded-xl p-3", live ? "bg-emerald-100 text-emerald-900" : "bg-muted")}>
        <span>{live ? `Voca is set up for ${p.name}.` : `Voca is set up for someone else.`}</span>
        {!live && (
          <button className="h-10 rounded-lg bg-foreground px-3 font-medium text-background" onClick={() => run({ action: "use", id: p.id }, `Voca now uses ${p.name}'s fixes`)}>
            Use for {p.name}
          </button>
        )}
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Recent turns</h2>
        {turns.length === 0 ? (
          <p className="text-muted-foreground">{live ? "Nothing yet. Turns show here as they finish." : `Use Voca for ${p.name} to see their turns.`}</p>
        ) : (
          turns.map((t) => <TurnRow key={t.at} turn={t} fixed={p.knownSubstitutions[t.heard]} onFix={(meant) => fix(t.heard, meant)} />)
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Fixes</h2>
        <p className="text-sm text-muted-foreground">When {p.name} sounds like this, Voca suggests what they meant first.</p>
        {subs.map(([heard, meant]) => (
          <div key={heard} className="flex items-center gap-2 rounded-lg border p-2">
            <span className="flex-1">
              &ldquo;{heard}&rdquo; → <b>{meant}</b>
            </span>
            <button
              aria-label={`Delete fix for ${heard}`}
              className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
              onClick={() => {
                const rest = Object.fromEntries(subs.filter(([k]) => k !== heard));
                void save({ ...p, knownSubstitutions: rest }, "Fix deleted");
              }}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
        <form
          key={`add-${p.id}`}
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const heard = String(f.get("heard")).trim();
            const meant = String(f.get("meant")).trim();
            if (heard && meant) void fix(heard, meant).then(() => e.currentTarget?.reset());
          }}
        >
          <input name="heard" placeholder="Sounds like (e.g. wah tah)" maxLength={200} className="h-10 min-w-0 flex-1 rounded-lg border px-2" />
          <input name="meant" placeholder="Means (e.g. Water, please.)" maxLength={200} className="h-10 min-w-0 flex-1 rounded-lg border px-2" />
          <button className="h-10 rounded-lg bg-foreground px-3 font-medium text-background">Add</button>
        </form>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">About {p.name}</h2>
        <form
          key={`about-${p.id}`}
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const lines = (k: string) => String(f.get(k)).split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 50);
            void save({ ...p, name: String(f.get("name")).trim() || p.name, commonNeeds: lines("needs"), notes: String(f.get("notes")) }, "Saved");
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            Name
            <input name="name" defaultValue={p.name} maxLength={60} className="h-10 rounded-lg border px-2 text-base" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Things they often ask for (one per line)
            <textarea name="needs" defaultValue={p.commonNeeds.join("\n")} rows={4} className="rounded-lg border p-2 text-base" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Notes for Voca (how they speak and move)
            <textarea name="notes" defaultValue={p.notes} maxLength={1000} rows={3} className="rounded-lg border p-2 text-base" />
          </label>
          <button className="h-10 self-start rounded-lg bg-foreground px-4 font-medium text-background">Save</button>
        </form>
      </section>
    </div>
  );
}

function TurnRow({ turn, fixed, onFix }: { turn: HelperTurn; fixed?: string; onFix: (meant: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [meant, setMeant] = useState(fixed ?? turn.said ?? "");
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3">
      <p className="text-sm text-muted-foreground">
        {new Date(turn.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · Heard &ldquo;{turn.heard}&rdquo;
      </p>
      <p className={cn("font-medium", !turn.said && "text-amber-700")}>{turn.said ? `Said: ${turn.said}` : "None of the guesses fitted"}</p>
      {fixed && <p className="text-sm text-emerald-700">Fixed: means &ldquo;{fixed}&rdquo;</p>}
      {editing ? (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (meant.trim()) void onFix(meant.trim()).then(() => setEditing(false));
          }}
        >
          <input autoFocus value={meant} onChange={(e) => setMeant(e.target.value)} maxLength={200} placeholder="What they meant" className="h-10 min-w-0 flex-1 rounded-lg border px-2" />
          <button className="h-10 rounded-lg bg-foreground px-3 font-medium text-background">Save</button>
        </form>
      ) : (
        <button className="h-10 self-start rounded-lg bg-muted px-3 font-medium" onClick={() => setEditing(true)}>
          {fixed ? "Change fix" : "Fix"}
        </button>
      )}
    </div>
  );
}
