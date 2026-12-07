import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { HistoryEntry, Profile } from "@/lib/types";
// Bundled at build time so it works on Vercel's read-only filesystem.
import profileJson from "../../../data/profile.json";

const profile = profileJson as Profile;

export interface Store {
  getProfile(): Promise<Profile>;
  /** Newest last. */
  getHistory(limit: number): Promise<HistoryEntry[]>;
  appendHistory(entry: HistoryEntry): Promise<void>;
}

/** Local demo store: history lives in data/history.json. */
export class JsonFileStore implements Store {
  private file = path.join(process.cwd(), "data", "history.json");
  private writes = Promise.resolve();

  async getProfile() {
    return profile;
  }

  async getHistory(limit: number) {
    return (await this.readAll()).slice(-limit);
  }

  appendHistory(entry: HistoryEntry) {
    // Serialise writes so two quick appends can't overwrite each other.
    const run = this.writes.then(async () => {
      const all = [...(await this.readAll()), entry];
      const tmp = `${this.file}.tmp`;
      await writeFile(tmp, JSON.stringify(all, null, 2) + "\n");
      await rename(tmp, this.file);
    });
    this.writes = run.catch(() => {});
    return run;
  }

  private async readAll(): Promise<HistoryEntry[]> {
    try {
      return JSON.parse(await readFile(this.file, "utf8"));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw e;
    }
  }
}

// shortcut: in-memory history resets on every cold start, upgrade to Upstash/Vercel KV if persistent history is needed on Vercel.
const memoryHistory: HistoryEntry[] = [];

export class MemoryStore implements Store {
  async getProfile() {
    return profile;
  }

  async getHistory(limit: number) {
    return memoryHistory.slice(-limit);
  }

  async appendHistory(entry: HistoryEntry) {
    memoryHistory.push(entry);
  }
}

let store: Store | undefined;

/** Vercel's filesystem is read-only, so history is kept in memory there. */
export function getStore(): Store {
  return (store ??= process.env.VERCEL ? new MemoryStore() : new JsonFileStore());
}
