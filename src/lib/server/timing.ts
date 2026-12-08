// Server only. Per-turn step times, logged as numbers only (never what was said or shown).
// Times are seconds after the frame reached the server.
const g = globalThis as typeof globalThis & { __vocaTiming?: Map<number, Record<string, number>> };
const runs = (g.__vocaTiming ??= new Map());

/** Records the first time `step` happens in `run`; logs a line when a turn's guesses are in and when its voice is served. */
export function mark(run: number, step: string) {
  if (step === "received") {
    for (const r of runs.keys()) if (r < run - 5) runs.delete(r);
    runs.set(run, {});
  }
  const t = runs.get(run);
  if (!t || t[step] !== undefined) return;
  t[step] = performance.now();
  if (step === "guesses" || step === "audioServed") {
    const at = (k: string) => (t[k] === undefined ? "-" : ((t[k] - t.received) / 1000).toFixed(2));
    const steps = step === "guesses" ? ["transcript", "firstGuess", "guesses"] : ["voiceReady", "yes", "audioServed"];
    console.log(`timing run ${run}: ${steps.map((k) => `${k} ${at(k)}s`).join(", ")}`);
  }
}
