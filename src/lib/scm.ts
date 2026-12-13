import type { FileNode } from '../store/types';

export type ChangeStatus = 'M' | 'A' | 'D';
export interface Change {
  path: string;
  status: ChangeStatus;
}

/** Working tree (editor buffers) vs the last commit baseline. */
export function computeChanges(entries: Record<string, FileNode>, baseline: Record<string, string>): Change[] {
  const out: Change[] = [];
  for (const n of Object.values(entries)) {
    if (n.kind !== 'file' || n.content === undefined) continue;
    const base = baseline[n.path];
    if (base === undefined) out.push({ path: n.path, status: 'A' });
    else if (base !== n.content) out.push({ path: n.path, status: 'M' });
  }
  for (const path of Object.keys(baseline)) if (!entries[path]) out.push({ path, status: 'D' });
  return out.sort((a, b) => a.path.localeCompare(b.path));
}
