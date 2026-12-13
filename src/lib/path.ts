/** Workspace paths are POSIX-style and relative to the workspace root ("src/App.tsx"). */

export function basename(path: string): string {
  const i = path.lastIndexOf('/');
  return i === -1 ? path : path.slice(i + 1);
}

export function dirname(path: string): string {
  const i = path.lastIndexOf('/');
  return i === -1 ? '' : path.slice(0, i);
}

export function join(...parts: string[]): string {
  return normalize(parts.filter(Boolean).join('/'));
}

export function extname(path: string): string {
  const name = basename(path);
  const i = name.lastIndexOf('.');
  return i <= 0 ? '' : name.slice(i).toLowerCase();
}

/** Resolves "." and ".." segments and strips leading/trailing slashes. */
export function normalize(path: string): string {
  const out: string[] = [];
  for (const seg of path.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') out.pop();
    else out.push(seg);
  }
  return out.join('/');
}

export function isInside(path: string, dir: string): boolean {
  return dir === '' || path === dir || path.startsWith(dir + '/');
}

/** Replaces the `from` prefix of `path` with `to` (used when renaming folders). */
export function reparent(path: string, from: string, to: string): string {
  if (path === from) return to;
  return to + path.slice(from.length);
}

export function isValidName(name: string): boolean {
  return name.length > 0 && !/[\\/:*?"<>|]/.test(name) && name !== '.' && name !== '..';
}
