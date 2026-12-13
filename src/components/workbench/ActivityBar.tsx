import { motion } from 'motion/react';
import { Blocks, Files, GitBranch, Paintbrush, Search, Settings } from 'lucide-react';
import { useStore, type SidebarView } from '../../store';
import { useChanges } from '../../hooks';
import { formatKeys } from '../../lib/platform';

const ITEMS: { view: SidebarView; label: string; Icon: typeof Files; keys?: string }[] = [
  { view: 'explorer', label: 'Explorer', Icon: Files, keys: 'mod+shift+e' },
  { view: 'search', label: 'Search', Icon: Search, keys: 'mod+shift+f' },
  { view: 'scm', label: 'Source Control', Icon: GitBranch, keys: 'mod+shift+g' },
  { view: 'extensions', label: 'Extensions', Icon: Blocks, keys: 'mod+shift+x' },
  { view: 'flair', label: 'Theme & Flair', Icon: Paintbrush },
];

export function ActivityBar() {
  const activeView = useStore((s) => s.activeView);
  const sidebarVisible = useStore((s) => s.sidebarVisible);
  const showView = useStore((s) => s.showView);
  const openPalette = useStore((s) => s.openPalette);
  const changes = useChanges().length;

  return (
    <nav aria-label="Activity Bar" className="glass relative z-10 flex w-12 shrink-0 flex-col items-center border-r border-line bg-surface py-1.5">
      {ITEMS.map(({ view, label, Icon, keys }) => {
        const active = sidebarVisible && activeView === view;
        return (
          <button
            key={view}
            type="button"
            title={keys ? `${label} (${formatKeys(keys)})` : label}
            aria-label={label}
            aria-pressed={active}
            onClick={() => showView(view)}
            className={`relative flex h-11 w-12 items-center justify-center transition-colors ${active ? 'text-fg' : 'text-muted hover:text-fg'}`}
          >
            {active && (
              <motion.span layoutId="activity-indicator" className="absolute top-2 bottom-2 left-0 w-[2px] rounded-r bg-accent shadow-[0_0_10px_var(--mc-accent)]" />
            )}
            <motion.span whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }}>
              <Icon className="h-[22px] w-[22px]" strokeWidth={1.6} />
            </motion.span>
            {view === 'scm' && changes > 0 && (
              <span className="absolute right-1.5 bottom-1.5 min-w-4 rounded-full bg-accent px-1 text-center text-[9px] leading-4 font-semibold text-accent-fg">
                {changes}
              </span>
            )}
          </button>
        );
      })}
      <div className="flex-1" />
      <button
        type="button"
        title={`Command Palette (${formatKeys('mod+shift+p')})`}
        aria-label="Command Palette"
        onClick={() => openPalette('commands')}
        className="flex h-11 w-12 items-center justify-center text-muted transition-colors hover:text-fg"
      >
        <Settings className="h-[22px] w-[22px]" strokeWidth={1.6} />
      </button>
    </nav>
  );
}
