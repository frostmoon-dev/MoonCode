import { Blocks, Files, GitBranch, Search, Settings2 } from 'lucide-react';
import { useStore, type SidebarView } from '../../store';
import { useChanges } from '../../hooks';
import { formatKeys } from '../../lib/platform';

const ITEMS: { view: SidebarView; label: string; Icon: typeof Files; keys?: string }[] = [
  { view: 'explorer', label: 'Explorer', Icon: Files, keys: 'mod+shift+e' },
  { view: 'search', label: 'Search', Icon: Search, keys: 'mod+shift+f' },
  { view: 'scm', label: 'Source control', Icon: GitBranch, keys: 'mod+shift+g' },
  { view: 'extensions', label: 'Extensions', Icon: Blocks, keys: 'mod+shift+x' },
];

function RailButton({ view, label, Icon, keys, badge }: (typeof ITEMS)[number] & { badge?: number }) {
  const active = useStore((s) => s.sidebarVisible && s.activeView === view);
  const showView = useStore((s) => s.showView);
  return (
    <button
      type="button"
      className="rail-btn"
      title={keys ? `${label} (${formatKeys(keys)})` : label}
      aria-label={badge ? `${label}, ${badge} changes` : label}
      aria-pressed={active}
      onClick={() => showView(view)}
    >
      <Icon className="h-5 w-5" strokeWidth={1.75} />
      {!!badge && (
        <span className="num absolute -top-0.5 -right-0.5 min-w-[18px] rounded-full bg-accent px-1 text-center text-[10px] leading-[18px] font-semibold text-on-accent">
          {badge}
        </span>
      )}
    </button>
  );
}

export function ActivityBar() {
  const changes = useChanges().length;
  return (
    <nav aria-label="Views" className="flex shrink-0 flex-col items-center gap-2 py-1 max-[600px]:hidden">
      {ITEMS.map((item) => (
        <RailButton key={item.view} {...item} badge={item.view === 'scm' ? changes : undefined} />
      ))}
      <div className="flex-1" />
      <RailButton view="appearance" label="Appearance" Icon={Settings2} keys="mod+," />
    </nav>
  );
}
