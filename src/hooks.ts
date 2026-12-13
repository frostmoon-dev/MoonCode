import { useMemo, useSyncExternalStore } from 'react';
import { useStore } from './store';
import { computeChanges } from './lib/scm';

const NONE: never[] = [];

/** Phone-width screens, where long lines wrap and the minimap is hidden. */
export const NARROW_QUERY = '(max-width: 600px)';
const narrowMql = typeof window !== 'undefined' ? window.matchMedia(NARROW_QUERY) : null;
export function useIsNarrow() {
  return useSyncExternalStore(
    (cb) => {
      narrowMql?.addEventListener('change', cb);
      return () => narrowMql?.removeEventListener('change', cb);
    },
    () => !!narrowMql?.matches,
  );
}

/** Changed files: from git for cloned repositories, otherwise against the in-browser baseline. */
export function useChanges() {
  const isGit = useStore((s) => s.workspace?.kind === 'git');
  const gitChanges = useStore((s) => s.git?.changes ?? NONE);
  const entries = useStore((s) => (isGit ? null : s.entries));
  const baseline = useStore((s) => (isGit ? null : s.baseline));
  return useMemo(() => (isGit ? gitChanges : computeChanges(entries ?? {}, baseline ?? {})), [isGit, gitChanges, entries, baseline]);
}

export function useIsDirty(path: string) {
  return useStore((s) => {
    const n = s.entries[path];
    return !!n && n.content !== n.saved;
  });
}
