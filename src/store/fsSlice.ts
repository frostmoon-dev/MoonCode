import type { StateCreator } from 'zustand';
import type { AppState } from './index';
import type { FileNode } from './types';
import type { EntryKind, FsProvider, WorkspaceKind } from '../fs/types';
import { MemoryProvider } from '../fs/memoryProvider';
import { FsAccessProvider } from '../fs/fsAccessProvider';
import { basename, dirname, isInside, isValidName, join, reparent } from '../lib/path';

let provider: FsProvider | null = null;
export const getProvider = () => provider;

/** Which workspace to reopen after a reload. Local folders can't be reopened without a new pick. */
const LAST_WORKSPACE_KEY = 'mooncode:last-workspace';
function rememberWorkspace(kind: WorkspaceKind, name: string) {
  try {
    if (kind === 'local') return;
    localStorage.setItem(LAST_WORKSPACE_KEY, JSON.stringify({ kind, name }));
  } catch {
    /* storage unavailable */
  }
}
function lastWorkspace(): { kind: WorkspaceKind; name: string } | null {
  try {
    return JSON.parse(localStorage.getItem(LAST_WORKSPACE_KEY) ?? 'null');
  } catch {
    return null;
  }
}

export interface FsSlice {
  workspace: { name: string; kind: WorkspaceKind } | null;
  entries: Record<string, FileNode>;
  /**
   * Source-control baseline: file contents when the workspace was opened or
   * last "committed". Files missing here are untracked (added).
   */
  baseline: Record<string, string>;
  expanded: Record<string, boolean>;
  selectedPath: string | null;
  fsBusy: boolean;

  /** Opens the last workspace (a cloned repository or the sample). Pass true to go straight to the sample. */
  initWorkspace: (sampleOnly?: boolean) => Promise<void>;
  mountProvider: (p: FsProvider) => Promise<void>;
  /** Reads the file list again and reloads open files from storage (after a pull). */
  reloadWorkspace: () => Promise<void>;
  openLocalFolder: () => Promise<void>;
  resetSampleWorkspace: () => Promise<void>;
  ensureLoaded: (path: string) => Promise<string | undefined>;
  setContent: (path: string, content: string) => void;
  saveFile: (path: string) => Promise<boolean>;
  saveAll: () => Promise<void>;
  revertFile: (path: string) => void;
  createEntry: (parentDir: string, name: string, kind: EntryKind) => Promise<string | null>;
  renameEntry: (path: string, newName: string) => Promise<boolean>;
  deleteEntry: (path: string) => Promise<void>;
  toggleExpanded: (path: string, open?: boolean) => void;
  setSelectedPath: (path: string | null) => void;
  commitAll: () => void;
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const createFsSlice: StateCreator<AppState, [], [], FsSlice> = (set, get) => {
  async function mount(p: FsProvider) {
    set({ fsBusy: true });
    try {
      const listed = await p.list();
      const entries: Record<string, FileNode> = {};
      const baseline: Record<string, string> = {};
      for (const e of listed) {
        entries[e.path] = { path: e.path, kind: e.kind, content: e.content, saved: e.content };
        if (e.kind === 'file' && e.content !== undefined) baseline[e.path] = e.content;
      }
      provider = p;
      const sameWorkspace = get().workspace?.name === p.name && get().workspace?.kind === p.kind;
      set({
        workspace: { name: p.name, kind: p.kind },
        entries,
        baseline,
        selectedPath: null,
        expanded: sameWorkspace ? get().expanded : { src: true },
      });
      get().pruneTabs((path) => entries[path]?.kind === 'file');
      if (!sameWorkspace) get().resetEditors();
      // Files load lazily in some workspaces; load the ones already open in tabs.
      for (const path of new Set(get().groups.flatMap((g) => g.tabs.map((t) => t.path)))) await get().ensureLoaded(path);
      rememberWorkspace(p.kind, p.name);
      const where = p.kind === 'memory' ? 'browser storage' : p.kind === 'git' ? 'git repository in this browser' : 'local folder';
      get().log('info', `Opened workspace "${p.name}" (${listed.length} entries, ${where})`);
    } finally {
      set({ fsBusy: false });
    }
  }

  return {
    workspace: null,
    entries: {},
    baseline: {},
    expanded: { src: true },
    selectedPath: null,
    fsBusy: false,

    async initWorkspace(sampleOnly) {
      const last = sampleOnly ? null : lastWorkspace();
      if (last?.kind === 'git' && (await get().openRepo(last.name))) return;
      await mount(new MemoryProvider());
      set({ git: null });
    },

    async mountProvider(p) {
      await mount(p);
      if (p.kind !== 'git') set({ git: null });
    },

    async reloadWorkspace() {
      if (!provider) return;
      const loaded = Object.values(get().entries)
        .filter((n) => n.kind === 'file' && n.content !== undefined)
        .map((n) => n.path);
      await mount(provider);
      for (const path of loaded) {
        if (!get().entries[path]) continue;
        set((s) => {
          const { [path]: _gone, ...baseline } = s.baseline;
          return { baseline };
        });
        await get().ensureLoaded(path);
      }
    },

    async openLocalFolder() {
      try {
        const p = await FsAccessProvider.pick();
        if (!p) return;
        await mount(p);
        get().toast('success', `Opened folder "${p.name}"`, 'Files are read and saved directly on your disk.');
      } catch (e) {
        get().toast('error', 'Could not open folder', errMsg(e));
      }
    },

    async resetSampleWorkspace() {
      await mount(new MemoryProvider(true));
      get().resetEditors();
      get().toast('info', 'Sample workspace restored');
    },

    async ensureLoaded(path) {
      const node = get().entries[path];
      if (!node || node.kind !== 'file') return undefined;
      if (node.content !== undefined) return node.content;
      if (!provider) return undefined;
      try {
        const text = await provider.readFile(path);
        // Git workspaces diff against the last commit; the others against the file as first opened.
        const base = provider.readBase ? await provider.readBase(path) : text;
        set((s) => ({
          entries: { ...s.entries, [path]: { ...s.entries[path], content: text, saved: text } },
          baseline: path in s.baseline || base === undefined ? s.baseline : { ...s.baseline, [path]: base },
        }));
        return text;
      } catch (e) {
        get().toast('error', `Could not read ${basename(path)}`, errMsg(e));
        return undefined;
      }
    },

    setContent(path, content) {
      const node = get().entries[path];
      if (!node || node.content === content) return;
      set((s) => ({ entries: { ...s.entries, [path]: { ...node, content } } }));
    },

    async saveFile(path) {
      const node = get().entries[path];
      if (!node || node.content === undefined || !provider) return false;
      const content = node.content;
      try {
        await provider.writeFile(path, content);
        set((s) => ({ entries: { ...s.entries, [path]: { ...s.entries[path], saved: content } } }));
        get().log('info', `Saved ${path}`);
        get().refreshGit();
        return true;
      } catch (e) {
        get().toast('error', `Could not save ${basename(path)}`, errMsg(e));
        return false;
      }
    },

    async saveAll() {
      const dirty = Object.values(get().entries).filter((n) => n.kind === 'file' && n.content !== n.saved);
      for (const n of dirty) await get().saveFile(n.path);
      if (dirty.length) get().toast('success', `Saved ${dirty.length} file${dirty.length > 1 ? 's' : ''}`);
    },

    revertFile(path) {
      const node = get().entries[path];
      if (!node || node.saved === undefined) return;
      set((s) => ({ entries: { ...s.entries, [path]: { ...node, content: node.saved } } }));
    },

    async createEntry(parentDir, name, kind) {
      name = name.trim();
      if (!isValidName(name.split('/').pop() ?? '')) {
        get().toast('warning', 'Invalid name', `"${name}" cannot be used as a file or folder name.`);
        return null;
      }
      const path = join(parentDir, name);
      if (get().entries[path]) {
        get().toast('warning', 'Already exists', `${path} already exists.`);
        return null;
      }
      if (!provider) return null;
      try {
        if (kind === 'file') await provider.writeFile(path, '');
        else await provider.mkdir(path);
      } catch (e) {
        get().toast('error', 'Could not create entry', errMsg(e));
        return null;
      }
      set((s) => {
        const entries = { ...s.entries };
        const expanded = { ...s.expanded };
        for (let d = dirname(path); d; d = dirname(d)) {
          entries[d] ??= { path: d, kind: 'dir' };
          expanded[d] = true;
        }
        entries[path] = kind === 'file' ? { path, kind, content: '', saved: '' } : { path, kind };
        return { entries, expanded, selectedPath: path };
      });
      get().log('info', `Created ${kind === 'file' ? 'file' : 'folder'} ${path}`);
      get().refreshGit();
      return path;
    },

    async renameEntry(path, newName) {
      const node = get().entries[path];
      newName = newName.trim();
      if (!node || newName === basename(path)) return false;
      if (!isValidName(newName)) {
        get().toast('warning', 'Invalid name', `"${newName}" cannot be used as a name.`);
        return false;
      }
      const to = join(dirname(path), newName);
      if (get().entries[to]) {
        get().toast('warning', 'Already exists', `${to} already exists.`);
        return false;
      }
      if (!provider) return false;
      try {
        await provider.rename(path, to, node.kind);
      } catch (e) {
        get().toast('error', 'Rename failed', errMsg(e));
        return false;
      }
      const move = (p: string) => (isInside(p, path) ? reparent(p, path, to) : p);
      set((s) => {
        const entries: Record<string, FileNode> = {};
        for (const [p, n] of Object.entries(s.entries)) entries[move(p)] = { ...n, path: move(p) };
        const expanded: Record<string, boolean> = {};
        for (const [p, v] of Object.entries(s.expanded)) expanded[move(p)] = v;
        return { entries, expanded, selectedPath: to };
      });
      get().remapTabs(move);
      get().log('info', `Renamed ${path} → ${to}`);
      get().refreshGit();
      return true;
    },

    async deleteEntry(path) {
      const node = get().entries[path];
      if (!node || !provider) return;
      try {
        await provider.remove(path, node.kind);
      } catch (e) {
        get().toast('error', 'Delete failed', errMsg(e));
        return;
      }
      set((s) => {
        const entries = { ...s.entries };
        for (const p of Object.keys(entries)) if (isInside(p, path)) delete entries[p];
        return { entries, selectedPath: null };
      });
      get().pruneTabs((p) => !isInside(p, path));
      get().log('info', `Deleted ${path}`);
      get().refreshGit();
    },

    toggleExpanded(path, open) {
      set((s) => ({ expanded: { ...s.expanded, [path]: open ?? !s.expanded[path] } }));
    },

    setSelectedPath(path) {
      set({ selectedPath: path });
    },

    commitAll() {
      const baseline: Record<string, string> = {};
      for (const n of Object.values(get().entries)) {
        if (n.kind === 'file' && n.saved !== undefined) baseline[n.path] = n.saved;
      }
      set({ baseline });
    },
  };
};
