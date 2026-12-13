import type { StateCreator } from 'zustand';
import type { AppState } from './index';
import type { Change } from '../lib/scm';
import type { Author, GitProvider, RepoInfo } from '../git/client';
import { getProvider } from './fsSlice';
import { basename, dirname } from '../lib/path';
import { explainGitError } from '../git/url';

/** The git module (isomorphic-git, lightning-fs, Buffer) loads only when a repository is used. */
export const loadGit = () => import('../git/client');

const AUTHOR_KEY = 'mooncode:git-author';

function readAuthor(): Author | null {
  try {
    const a = JSON.parse(localStorage.getItem(AUTHOR_KEY) ?? 'null') as Author | null;
    return a?.name && a?.email ? a : null;
  } catch {
    return null;
  }
}

export interface GitState {
  branch: string;
  /** Saved files that differ from the last commit. */
  changes: Change[];
  /** Local commits not yet pushed. */
  ahead: number;
}

export type GitBusy = 'commit' | 'pull' | 'push' | null;
export type GitDialog = 'clone' | 'workspaces' | null;

export interface TokenRequest {
  host: string;
  retry: boolean;
  resolve: (token: string | undefined) => void;
}

export interface CloneRequest {
  url: string;
  host: string;
  name: string;
  token?: string;
  fullHistory?: boolean;
  onProgress?: (e: { phase: string; loaded: number; total: number }) => void;
  shouldStop?: () => boolean;
}

export interface GitSlice {
  git: GitState | null;
  gitBusy: GitBusy;
  repos: RepoInfo[];
  gitDialog: GitDialog;
  tokenRequest: TokenRequest | null;
  author: Author | null;

  loadRepos: () => Promise<void>;
  openRepo: (name: string) => Promise<boolean>;
  cloneRepo: (req: CloneRequest) => Promise<void>;
  deleteRepo: (name: string) => Promise<void>;
  refreshGit: () => void;
  refreshGitNow: () => Promise<void>;
  gitCommit: (message: string) => Promise<boolean>;
  gitPush: () => Promise<void>;
  gitPull: () => Promise<void>;
  askToken: (host: string, retry: boolean) => Promise<string | undefined>;
  resolveToken: (token: string | undefined, remember: boolean) => void;
  setAuthor: (author: Author) => void;
  setGitDialog: (d: GitDialog) => void;
  discardChange: (change: Change) => Promise<void>;
}

const errMsg = async (e: unknown) => explainGitError(e);
const cancelled = (e: unknown) => (e as { code?: string })?.code === 'UserCanceledError';

export const createGitSlice: StateCreator<AppState, [], [], GitSlice> = (set, get) => {
  const repo = () => {
    const p = getProvider();
    return p?.kind === 'git' ? (p as GitProvider) : null;
  };
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;

  return {
    git: null,
    gitBusy: null,
    repos: [],
    gitDialog: null,
    tokenRequest: null,
    author: readAuthor(),

    async loadRepos() {
      const { listRepos } = await loadGit();
      set({ repos: await listRepos() });
    },

    async openRepo(name) {
      const { listRepos, GitProvider } = await loadGit();
      const info = (await listRepos()).find((r) => r.name === name);
      if (!info) return false;
      try {
        await get().mountProvider(new GitProvider(info));
        await get().refreshGitNow();
        return true;
      } catch (e) {
        get().toast('error', `Could not open ${name}`, await errMsg(e));
        return false;
      }
    },

    async cloneRepo(req) {
      const git = await loadGit();
      const info = await git.cloneRepo({ ...req, ask: get().askToken });
      void git.requestPersistentStorage();
      await get().loadRepos();
      await get().openRepo(info.name);
      get().log('info', `Cloned ${req.url} into "${info.name}"`);
      get().toast('success', `Cloned ${info.name}`, 'It’s saved in this browser, so it’s here next time too.');
    },

    async deleteRepo(name) {
      const { deleteRepo } = await loadGit();
      const open = get().workspace?.kind === 'git' && get().workspace?.name === name;
      await deleteRepo(name);
      await get().loadRepos();
      if (open) await get().initWorkspace(true);
      get().toast('info', `Deleted ${name} from this browser`);
    },

    refreshGit() {
      if (!repo()) return;
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => void get().refreshGitNow(), 250);
    },

    async refreshGitNow() {
      const r = repo();
      if (!r) {
        set({ git: null });
        return;
      }
      try {
        const [branch, changes, ahead] = await Promise.all([r.branch(), r.status(), r.ahead()]);
        if (repo() === r) set({ git: { branch, changes, ahead } });
      } catch (e) {
        get().log('warn', `Could not read git status: ${(e as Error).message}`);
      }
    },

    async gitCommit(message) {
      const r = repo();
      const author = get().author;
      if (!r || !author || get().gitBusy) return false;
      set({ gitBusy: 'commit' });
      try {
        await get().saveAll();
        const changes = await r.status();
        if (!changes.length) {
          get().toast('info', 'Nothing to commit', 'Save a change first.');
          return false;
        }
        const id = await r.commit(message.trim(), author);
        // The committed content is now the base for diffs.
        set((s) => {
          const baseline = { ...s.baseline };
          for (const c of changes) {
            const n = s.entries[c.path];
            if (c.status === 'D' || !n || n.saved === undefined) delete baseline[c.path];
            else baseline[c.path] = n.saved;
          }
          return { baseline };
        });
        await get().refreshGitNow();
        get().log('info', `Committed ${id}: ${message.trim()}`);
        get().toast('success', `Committed ${changes.length} file${changes.length > 1 ? 's' : ''}`, 'Push when you’re ready to send it.');
        return true;
      } catch (e) {
        get().toast('error', 'Commit failed', await errMsg(e));
        return false;
      } finally {
        set({ gitBusy: null });
      }
    },

    async gitPush() {
      const r = repo();
      if (!r || get().gitBusy) return;
      await get().refreshGitNow();
      if (!get().git?.ahead) {
        get().toast('info', 'Nothing to push', 'Commit a change first.');
        return;
      }
      set({ gitBusy: 'push' });
      try {
        const n = get().git?.ahead ?? 0;
        await r.push(get().askToken);
        await get().refreshGitNow();
        get().log('info', `Pushed ${n} commit(s) to ${r.info.url}`);
        get().toast('success', `Pushed ${n} commit${n > 1 ? 's' : ''}`, r.info.url.replace(/^https:\/\//, ''));
      } catch (e) {
        if (cancelled(e)) get().toast('info', 'Push cancelled', 'Your commits are still here. Push again when you have a token.');
        else get().toast('error', 'Push failed', await errMsg(e));
      } finally {
        set({ gitBusy: null });
      }
    },

    async gitPull() {
      const r = repo();
      if (!r || get().gitBusy) return;
      const dirty = Object.values(get().entries).some((n) => n.kind === 'file' && n.content !== n.saved);
      await get().refreshGitNow();
      if (dirty || get().git?.changes.length) {
        get().toast('warning', 'Commit your changes first', 'Pulling needs a clean working tree, so nothing of yours gets overwritten.');
        return;
      }
      set({ gitBusy: 'pull' });
      try {
        const before = await r.headOid();
        await r.pull(get().askToken, get().author);
        const after = await r.headOid();
        if (before === after) {
          get().toast('info', 'Already up to date');
        } else {
          await get().reloadWorkspace();
          get().toast('success', 'Pulled the latest changes');
        }
        await get().refreshGitNow();
      } catch (e) {
        if (cancelled(e)) get().toast('info', 'Pull cancelled');
        else get().toast('error', 'Pull failed', await errMsg(e));
      } finally {
        set({ gitBusy: null });
      }
    },

    askToken(host, retry) {
      get().tokenRequest?.resolve(undefined);
      return new Promise((resolve) => set({ tokenRequest: { host, retry, resolve } }));
    },

    resolveToken(token, remember) {
      const req = get().tokenRequest;
      if (!req) return;
      set({ tokenRequest: null });
      if (token && remember) void loadGit().then((g) => g.rememberToken(req.host, token));
      req.resolve(token || undefined);
    },

    setAuthor(author) {
      localStorage.setItem(AUTHOR_KEY, JSON.stringify(author));
      set({ author });
    },

    setGitDialog(d) {
      set({ gitDialog: d });
      if (d) void get().loadRepos();
    },

    async discardChange(change) {
      const st = get();
      const p = getProvider();
      if (!p) return;
      const base = p.readBase ? await p.readBase(change.path) : st.baseline[change.path];
      if (change.status === 'A') {
        if (st.entries[change.path]) await st.deleteEntry(change.path);
        else await p.remove(change.path, 'file');
      } else if (base !== undefined) {
        if (!st.entries[change.path]) {
          const path = await st.createEntry(dirname(change.path), basename(change.path), 'file');
          if (!path) return;
        }
        await st.ensureLoaded(change.path);
        get().setContent(change.path, base);
        await get().saveFile(change.path);
      }
      get().refreshGit();
    },
  };
};
