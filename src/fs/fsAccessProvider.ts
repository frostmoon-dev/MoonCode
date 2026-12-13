import type { EntryKind, FsProvider, ListedEntry } from './types';
import { basename, dirname } from '../lib/path';

const IGNORED = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.turbo', '.cache', 'coverage']);
const MAX_ENTRIES = 5000;

export const supportsFsAccess = () => typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';

/** A real folder on disk, opened with the File System Access API. */
export class FsAccessProvider implements FsProvider {
  readonly kind = 'local' as const;
  readonly name: string;

  constructor(private readonly root: FileSystemDirectoryHandle) {
    this.name = root.name;
  }

  static async pick(): Promise<FsAccessProvider | null> {
    if (!window.showDirectoryPicker) throw new Error('This browser does not support opening local folders (try Chrome or Edge).');
    try {
      const handle = await window.showDirectoryPicker({ id: 'mooncode', mode: 'readwrite' });
      return new FsAccessProvider(handle);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return null;
      throw err;
    }
  }

  private async dir(path: string, create = false): Promise<FileSystemDirectoryHandle> {
    let h = this.root;
    for (const seg of path.split('/').filter(Boolean)) h = await h.getDirectoryHandle(seg, { create });
    return h;
  }

  async list(): Promise<ListedEntry[]> {
    const out: ListedEntry[] = [];
    const walk = async (handle: FileSystemDirectoryHandle, prefix: string) => {
      for await (const child of handle.values()) {
        if (out.length >= MAX_ENTRIES) return;
        if (IGNORED.has(child.name)) continue;
        const path = prefix ? `${prefix}/${child.name}` : child.name;
        if (child.kind === 'directory') {
          out.push({ path, kind: 'dir' });
          await walk(child as FileSystemDirectoryHandle, path);
        } else out.push({ path, kind: 'file' });
      }
    };
    await walk(this.root, '');
    return out;
  }

  async readFile(path: string) {
    const parent = await this.dir(dirname(path));
    const fh = await parent.getFileHandle(basename(path));
    const file = await fh.getFile();
    if (file.size > 5 * 1024 * 1024) throw new Error(`${path} is larger than 5 MB and was not opened.`);
    return file.text();
  }

  async writeFile(path: string, content: string) {
    const parent = await this.dir(dirname(path), true);
    const fh = await parent.getFileHandle(basename(path), { create: true });
    const w = await fh.createWritable();
    await w.write(content);
    await w.close();
  }

  async mkdir(path: string) {
    await this.dir(path, true);
  }

  /** The API has no portable rename, so copy then delete. */
  async rename(from: string, to: string, kind: EntryKind) {
    if (kind === 'file') {
      await this.writeFile(to, await this.readFile(from));
    } else {
      await this.mkdir(to);
      const src = await this.dir(from);
      for await (const child of src.values()) {
        await this.rename(`${from}/${child.name}`, `${to}/${child.name}`, child.kind === 'directory' ? 'dir' : 'file');
      }
    }
    await this.remove(from, kind);
  }

  async remove(path: string, kind: EntryKind) {
    const parent = await this.dir(dirname(path));
    await parent.removeEntry(basename(path), { recursive: kind === 'dir' });
  }
}
