import { useMemo } from 'react';
import { useStore } from './store';
import { computeChanges } from './lib/scm';

export function useChanges() {
  const entries = useStore((s) => s.entries);
  const baseline = useStore((s) => s.baseline);
  return useMemo(() => computeChanges(entries, baseline), [entries, baseline]);
}

export function useIsDirty(path: string) {
  return useStore((s) => {
    const n = s.entries[path];
    return !!n && n.content !== n.saved;
  });
}
