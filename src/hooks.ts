import { useMemo } from 'react';
import { useStore } from './store';
import { computeChanges } from './lib/scm';
import { getTheme } from './themes/presets';

export function useChanges() {
  const entries = useStore((s) => s.entries);
  const baseline = useStore((s) => s.baseline);
  return useMemo(() => computeChanges(entries, baseline), [entries, baseline]);
}

export function useTheme() {
  const id = useStore((s) => s.flair.themeId);
  return getTheme(id);
}

export function useIsDirty(path: string) {
  return useStore((s) => {
    const n = s.entries[path];
    return !!n && n.content !== n.saved;
  });
}
