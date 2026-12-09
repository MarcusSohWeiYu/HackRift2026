import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { HistoryEntry, Patient, PatientsFile, Profile } from "@/lib/types";
import profileJson from "../../../data/profile.json";

/** First run: data/profile.json (in git) becomes the only patient. */
const seed: PatientsFile = { active: "sam", patients: [{ ...(profileJson as Profile), id: "sam" }] };

export interface Store {
  /** The patient using Voca now, or the one with this id. */
  getProfile(id?: string): Promise<Patient>;
  getPatients(): Promise<PatientsFile>;
  /** Adds the patient, or replaces the one with the same id. */
  savePatient(patient: Patient): Promise<void>;
  /** false when no patient has this id. */
  usePatient(id: string): Promise<boolean>;
  /** Newest last. With an id, only that patient's. */
  getHistory(limit: number, patientId?: string): Promise<HistoryEntry[]>;
  appendHistory(entry: HistoryEntry): Promise<void>;
}

/** Localhost only (D-012): history in data/history.json, patients in data/patients.json (both git-ignored). */
export class JsonFileStore implements Store {
  private file = path.join(process.cwd(), "data", "history.json");
  private patientsFile = path.join(process.cwd(), "data", "patients.json");
  private writes = Promise.resolve();

  async getProfile(id?: string) {
    const f = await this.getPatients();
    return f.patients.find((p) => p.id === (id ?? f.active)) ?? f.patients[0];
  }

  async getPatients(): Promise<PatientsFile> {
    return (await this.readJson<PatientsFile>(this.patientsFile)) ?? structuredClone(seed);
  }

  savePatient(patient: Patient) {
    return this.write(this.patientsFile, async () => {
      const f = await this.getPatients();
      const i = f.patients.findIndex((p) => p.id === patient.id);
      if (i < 0) f.patients.push(patient);
      else f.patients[i] = patient;
      return f;
    });
  }

  async usePatient(id: string) {
    let found = false;
    await this.write(this.patientsFile, async () => {
      const f = await this.getPatients();
      found = f.patients.some((p) => p.id === id);
      return found ? { ...f, active: id } : f;
    });
    return found;
  }

  async getHistory(limit: number, patientId?: string) {
    const all = (await this.readJson<HistoryEntry[]>(this.file)) ?? [];
    if (!patientId) return all.slice(-limit);
    const first = (await this.getPatients()).patients[0]?.id;
    return all.filter((h) => (h.patientId ?? first) === patientId).slice(-limit);
  }

  appendHistory(entry: HistoryEntry) {
    return this.write(this.file, async () => [...((await this.readJson<HistoryEntry[]>(this.file)) ?? []), entry]);
  }

  /** Serialise writes so two quick changes can't overwrite each other; tmp + rename so a crash never leaves half a file. */
  private write(file: string, next: () => Promise<unknown>) {
    const run = this.writes.then(async () => {
      const tmp = `${file}.tmp`;
      await writeFile(tmp, JSON.stringify(await next(), null, 2) + "\n");
      await rename(tmp, file);
    });
    this.writes = run.catch(() => {});
    return run;
  }

  /** null when the file doesn't exist yet. */
  private async readJson<T>(file: string): Promise<T | null> {
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }
}

let store: Store | undefined;

export function getStore(): Store {
  return (store ??= new JsonFileStore());
}
