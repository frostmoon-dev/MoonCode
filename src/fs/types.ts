export type EntryKind = 'file' | 'dir';
/** memory: the built-in sample; local: a folder on disk; git: a repository cloned into the browser. */
export type WorkspaceKind = 'memory' | 'local' | 'git';

export interface ListedEntry {
  path: string;
  kind: EntryKind;
  /** Present when the provider can return content cheaply (in-memory workspace). */
  content?: string;
}

/**
 * Storage backend for a workspace. Paths are POSIX-style, relative to the
 * workspace root. The store keeps the authoritative in-editor state; providers
 * only persist it.
 */
export interface FsProvider {
  readonly kind: WorkspaceKind;
  readonly name: string;
  list(): Promise<ListedEntry[]>;
  readFile(path: string): Promise<string>;
  writeFile(path: string, content: string): Promise<void>;
  mkdir(path: string): Promise<void>;
  rename(from: string, to: string, kind: EntryKind): Promise<void>;
  remove(path: string, kind: EntryKind): Promise<void>;
  /** Content as of the last commit, for providers backed by real version control. */
  readBase?(path: string): Promise<string | undefined>;
}
