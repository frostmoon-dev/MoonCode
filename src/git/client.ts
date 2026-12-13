/**
 * Real git in the browser: isomorphic-git over lightning-fs, one IndexedDB
 * database per cloned repository. Network requests go through the MoonCode
 * relay at /git-proxy (api/git-proxy.ts on the hosted site, the terminal
 * bridge locally), because git hosts don't allow browsers to call them.
 *
 * This module is loaded on demand, so the sample workspace doesn't pay for it.
 */
import { Buffer } from 'buffer';
// isomorphic-git expects Node's Buffer as a global.
(globalThis as { Buffer?: typeof Buffer }).Buffer ??= Buffer;

import LightningFS from '@isomorphic-git/lightning-fs';
import git, { type AuthCallback, type GitProgressEvent } from 'isomorphic-git';
import http from 'isomorphic-git/http/web';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import type { EntryKind, FsProvider, ListedEntry } from '../fs/types';
import type { Change } from '../lib/scm';
import { dirname } from '../lib/path';
import { authFor } from './url';

export interface RepoInfo {
  name: string;
  url: string;
  host: string;
  clonedAt: number;
}

export interface Author {
  name: string;
  email: string;
}

/** Asks the person for a token. Resolves to undefined if they cancel. */
export type AskToken = (host: string, retry: boolean) => Promise<string | undefined>;

const REGISTRY_KEY = 'mooncode:repos:v1';
const DB_PREFIX = 'mooncode-repo:';
const DIR = '/';
const MAX_ENTRIES = 20000;

const corsProxy = () => `${location.origin}/git-proxy`;
const fsCache = new Map<string, LightningFS>();

/**
 * lightning-fs saves its folder index a moment after each change. Save it now, so a reload or a
 * closed tab right after a clone or save doesn't lose files.
 */
async function flush(fs: LightningFS) {
  await fs.promises.flush();
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    for (const fs of fsCache.values()) void flush(fs).catch(() => {});
  });
}

function fsFor(name: string): LightningFS {
  let fs = fsCache.get(name);
  if (!fs) {
    fs = new LightningFS(DB_PREFIX + name);
    fsCache.set(name, fs);
  }
  return fs;
}

/* ---------- Registry of cloned repositories ---------- */

export async function listRepos(): Promise<RepoInfo[]> {
  try {
    return (await idbGet<RepoInfo[]>(REGISTRY_KEY)) ?? [];
  } catch {
    return [];
  }
}

async function saveRepos(repos: RepoInfo[]) {
  await idbSet(REGISTRY_KEY, repos);
}

function deleteDb(name: string): Promise<void> {
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
}

export async function deleteRepo(name: string) {
  fsCache.delete(name);
  await saveRepos((await listRepos()).filter((r) => r.name !== name));
  await deleteDb(DB_PREFIX + name);
  await deleteDb(DB_PREFIX + name + '_lock');
}

/** Asks the browser not to clear this site's storage under pressure (matters on iPad). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

/* ---------- Sign-in ---------- */

/** Tokens kept in memory for this tab only, when the person asked for that. Never written anywhere. */
const sessionTokens = new Map<string, string>();

export function rememberToken(host: string, token: string) {
  sessionTokens.set(host, token);
}

export function forgetTokens() {
  sessionTokens.clear();
}

function authCallbacks(host: string, ask: AskToken, firstToken?: string): { onAuth: AuthCallback; onAuthFailure: AuthCallback } {
  let pending = firstToken;
  const creds = async (retry: boolean) => {
    let token = pending ?? (retry ? undefined : sessionTokens.get(host));
    pending = undefined;
    if (retry) sessionTokens.delete(host);
    token ??= await ask(host, retry);
    return token ? authFor(host, token) : { cancel: true };
  };
  return { onAuth: () => creds(false), onAuthFailure: () => creds(true) };
}

/* ---------- Clone ---------- */

export interface CloneOptions {
  url: string;
  host: string;
  name: string;
  token?: string;
  fullHistory?: boolean;
  ask: AskToken;
  onProgress?: (e: GitProgressEvent) => void;
  /** Return true to stop the clone at the next progress update. */
  shouldStop?: () => boolean;
}

export async function cloneRepo(o: CloneOptions): Promise<RepoInfo> {
  const fs = new LightningFS(DB_PREFIX + o.name, { wipe: true });
  fsCache.set(o.name, fs);
  try {
    await git.clone({
      fs,
      http,
      dir: DIR,
      url: o.url,
      corsProxy: corsProxy(),
      singleBranch: true,
      depth: o.fullHistory ? undefined : 1,
      ...authCallbacks(o.host, o.ask, o.token),
      onProgress: (e) => {
        if (o.shouldStop?.()) throw Object.assign(new Error('Cancelled.'), { code: 'UserCanceledError' });
        o.onProgress?.(e);
      },
    });
  } catch (err) {
    fsCache.delete(o.name);
    await deleteDb(DB_PREFIX + o.name);
    await deleteDb(DB_PREFIX + o.name + '_lock');
    throw err;
  }
  await flush(fs);
  const info: RepoInfo = { name: o.name, url: o.url, host: o.host, clonedAt: Date.now() };
  await saveRepos([...(await listRepos()).filter((r) => r.name !== o.name), info]);
  return info;
}

/* ---------- Working with a cloned repository ---------- */

const abs = (path: string) => DIR + path;

function looksBinary(bytes: Uint8Array): boolean {
  const n = Math.min(bytes.length, 8000);
  for (let i = 0; i < n; i++) if (bytes[i] === 0) return true;
  return false;
}

/** A cloned repository as a workspace. Paths are relative to the repository root. */
export class GitProvider implements FsProvider {
  readonly kind = 'git' as const;
  readonly name: string;
  readonly info: RepoInfo;
  private fs: LightningFS;
  private cache = {};

  constructor(info: RepoInfo) {
    this.info = info;
    this.name = info.name;
    this.fs = fsFor(info.name);
  }

  private get p() {
    return this.fs.promises;
  }

  async list(): Promise<ListedEntry[]> {
    const out: ListedEntry[] = [];
    const walk = async (dir: string) => {
      for (const name of await this.p.readdir(abs(dir))) {
        if (out.length >= MAX_ENTRIES) return;
        if (!dir && name === '.git') continue;
        const path = dir ? `${dir}/${name}` : name;
        const st = await this.p.stat(abs(path));
        if (st.isDirectory()) {
          out.push({ path, kind: 'dir' });
          await walk(path);
        } else out.push({ path, kind: 'file' });
      }
    };
    await walk('');
    return out;
  }

  async readFile(path: string): Promise<string> {
    const bytes = await this.p.readFile(abs(path));
    if (looksBinary(bytes)) throw new Error('This is a binary file (an image or similar), so it can’t be edited here.');
    return new TextDecoder().decode(bytes);
  }

  /** The file as of the last commit, or undefined if git doesn't track it. */
  async readBase(path: string): Promise<string | undefined> {
    try {
      const oid = await git.resolveRef({ fs: this.fs, dir: DIR, ref: 'HEAD' });
      const { blob } = await git.readBlob({ fs: this.fs, dir: DIR, oid, filepath: path, cache: this.cache });
      return looksBinary(blob) ? undefined : new TextDecoder().decode(blob);
    } catch {
      return undefined;
    }
  }

  private async mkdirp(dir: string) {
    if (!dir) return;
    try {
      const st = await this.p.stat(abs(dir));
      if (st.isDirectory()) return;
    } catch {
      /* missing: create it below */
    }
    await this.mkdirp(dirname(dir));
    await this.p.mkdir(abs(dir));
  }

  async writeFile(path: string, content: string) {
    await this.mkdirp(dirname(path));
    await this.p.writeFile(abs(path), content, 'utf8');
    await flush(this.fs);
  }

  async mkdir(path: string) {
    await this.mkdirp(path);
    await flush(this.fs);
  }

  async rename(from: string, to: string) {
    await this.mkdirp(dirname(to));
    await this.p.rename(abs(from), abs(to));
    await flush(this.fs);
  }

  async remove(path: string, kind: EntryKind) {
    await this.removeTree(path, kind);
    await flush(this.fs);
  }

  private async removeTree(path: string, kind: EntryKind): Promise<void> {
    if (kind === 'file') return this.p.unlink(abs(path));
    for (const name of await this.p.readdir(abs(path))) {
      const child = `${path}/${name}`;
      const st = await this.p.stat(abs(child));
      await this.removeTree(child, st.isDirectory() ? 'dir' : 'file');
    }
    await this.p.rmdir(abs(path));
  }

  /* ---- git ---- */

  async headOid(): Promise<string> {
    return git.resolveRef({ fs: this.fs, dir: DIR, ref: 'HEAD' });
  }

  async branch(): Promise<string> {
    return (await git.currentBranch({ fs: this.fs, dir: DIR })) ?? 'HEAD';
  }

  /** Saved files compared with the last commit. */
  async status(): Promise<Change[]> {
    const rows = await git.statusMatrix({ fs: this.fs, dir: DIR, cache: this.cache });
    const out: Change[] = [];
    for (const [path, head, workdir] of rows) {
      if (head === 1 && workdir === 1) continue;
      if (head === 0 && workdir !== 0) out.push({ path, status: 'A' });
      else if (head === 1 && workdir === 0) out.push({ path, status: 'D' });
      else if (workdir === 2) out.push({ path, status: 'M' });
    }
    return out.sort((a, b) => a.path.localeCompare(b.path));
  }

  /** Commits on this branch that the remote doesn't have yet (counted up to 100). */
  async ahead(): Promise<number> {
    const branch = await this.branch();
    let remote: string | undefined;
    try {
      remote = await git.resolveRef({ fs: this.fs, dir: DIR, ref: `refs/remotes/origin/${branch}` });
    } catch {
      remote = undefined;
    }
    try {
      const commits = await git.log({ fs: this.fs, dir: DIR, ref: 'HEAD', depth: 100, cache: this.cache });
      const i = commits.findIndex((c) => c.oid === remote);
      return i === -1 ? (remote ? commits.length : 0) : i;
    } catch {
      return 0;
    }
  }

  /** Stages every change and commits it. Returns the short commit id. */
  async commit(message: string, author: Author): Promise<string> {
    for (const c of await this.status()) {
      if (c.status === 'D') await git.remove({ fs: this.fs, dir: DIR, filepath: c.path, cache: this.cache });
      else await git.add({ fs: this.fs, dir: DIR, filepath: c.path, cache: this.cache });
    }
    const oid = await git.commit({ fs: this.fs, dir: DIR, message, author, cache: this.cache });
    await flush(this.fs);
    return oid.slice(0, 7);
  }

  async push(ask: AskToken, onProgress?: (e: GitProgressEvent) => void) {
    const branch = await this.branch();
    const res = await git.push({
      fs: this.fs,
      http,
      dir: DIR,
      remote: 'origin',
      ref: branch,
      corsProxy: corsProxy(),
      ...authCallbacks(this.info.host, ask),
      onProgress,
    });
    await flush(this.fs);
    if (!res.ok) throw new Error(res.error ?? 'The remote rejected the push.');
  }

  /** Fetches and fast-forwards. Refuses if both sides have new commits. */
  async pull(ask: AskToken, author: Author | null, onProgress?: (e: GitProgressEvent) => void) {
    const branch = await this.branch();
    await git.pull({
      fs: this.fs,
      http,
      dir: DIR,
      ref: branch,
      singleBranch: true,
      fastForwardOnly: true,
      corsProxy: corsProxy(),
      author: author ?? { name: 'MoonCode', email: 'mooncode@localhost' },
      ...authCallbacks(this.info.host, ask),
      onProgress,
      cache: this.cache,
    });
    await flush(this.fs);
  }
}
