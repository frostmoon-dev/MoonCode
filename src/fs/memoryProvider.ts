import { get, set } from 'idb-keyval';
import type { EntryKind, FsProvider, ListedEntry } from './types';
import { SAMPLE_FILES } from './sampleWorkspace';
import { dirname, isInside, reparent } from '../lib/path';

const DB_KEY = 'mooncode:workspace:v1';

interface Snapshot {
  files: Record<string, string>;
  dirs: string[];
}

/** The built-in sample workspace, kept in IndexedDB so edits survive reloads. */
export class MemoryProvider implements FsProvider {
  readonly kind = 'memory' as const;
  readonly name = 'mooncode-sample';
  private files = new Map<string, string>();
  private dirs = new Set<string>();
  private ready: Promise<void>;
  private writeTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly reset = false) {
    this.ready = this.load();
  }

  private async load() {
    let snap: Snapshot | undefined;
    if (!this.reset) {
      try {
        snap = await get<Snapshot>(DB_KEY);
      } catch {
        snap = undefined; // IndexedDB unavailable (private mode) → in-memory only
      }
    }
    const files = snap?.files ?? SAMPLE_FILES;
    for (const [path, content] of Object.entries(files)) this.files.set(path, content);
    for (const d of snap?.dirs ?? []) this.dirs.add(d);
    for (const path of this.files.keys()) this.addParents(path);
    if (!snap) this.persist();
  }

  private addParents(path: string) {
    for (let d = dirname(path); d; d = dirname(d)) this.dirs.add(d);
  }

  private persist() {
    clearTimeout(this.writeTimer);
    this.writeTimer = setTimeout(() => {
      const snap: Snapshot = { files: Object.fromEntries(this.files), dirs: [...this.dirs] };
      set(DB_KEY, snap).catch(() => {});
    }, 150);
  }

  async list(): Promise<ListedEntry[]> {
    await this.ready;
    const out: ListedEntry[] = [...this.dirs].map((path) => ({ path, kind: 'dir' as const }));
    for (const [path, content] of this.files) out.push({ path, kind: 'file', content });
    return out;
  }

  async readFile(path: string) {
    await this.ready;
    const c = this.files.get(path);
    if (c === undefined) throw new Error(`File not found: ${path}`);
    return c;
  }

  async writeFile(path: string, content: string) {
    await this.ready;
    this.files.set(path, content);
    this.addParents(path);
    this.persist();
  }

  async mkdir(path: string) {
    await this.ready;
    this.dirs.add(path);
    this.addParents(path);
    this.persist();
  }

  async rename(from: string, to: string, kind: EntryKind) {
    await this.ready;
    if (kind === 'file') {
      const c = this.files.get(from) ?? '';
      this.files.delete(from);
      this.files.set(to, c);
      this.addParents(to);
    } else {
      for (const [p, c] of [...this.files]) {
        if (isInside(p, from)) {
          this.files.delete(p);
          this.files.set(reparent(p, from, to), c);
        }
      }
      for (const d of [...this.dirs]) {
        if (isInside(d, from)) {
          this.dirs.delete(d);
          this.dirs.add(reparent(d, from, to));
        }
      }
      this.addParents(to);
    }
    this.persist();
  }

  async remove(path: string, kind: EntryKind) {
    await this.ready;
    if (kind === 'file') this.files.delete(path);
    else {
      for (const p of [...this.files.keys()]) if (isInside(p, path)) this.files.delete(p);
      for (const d of [...this.dirs]) if (isInside(d, path)) this.dirs.delete(d);
    }
    this.persist();
  }
}
