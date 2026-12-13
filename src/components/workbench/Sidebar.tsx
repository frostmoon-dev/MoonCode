import { useEffect, useRef, useState } from 'react';
import { Blocks, Files, GitBranch, Search, Settings2, Sparkles, X } from 'lucide-react';
import { useStore, type SidebarView } from '../../store';
import { ExplorerView } from '../views/ExplorerView';
import { SearchView } from '../views/SearchView';
import { SourceControlView } from '../views/SourceControlView';
import { ClaudeView } from '../views/ClaudeView';
import { ExtensionsView } from '../views/ExtensionsView';
import { AppearanceView } from '../views/AppearanceView';
import { IconButton } from '../ui/IconButton';

const VIEWS: { view: SidebarView; title: string; Icon: typeof Files }[] = [
  { view: 'explorer', title: 'Explorer', Icon: Files },
  { view: 'search', title: 'Search', Icon: Search },
  { view: 'scm', title: 'Source control', Icon: GitBranch },
  { view: 'claude', title: 'Claude', Icon: Sparkles },
  { view: 'extensions', title: 'Extensions', Icon: Blocks },
  { view: 'appearance', title: 'Appearance', Icon: Settings2 },
];

function View({ view }: { view: SidebarView }) {
  switch (view) {
    case 'explorer':
      return <ExplorerView />;
    case 'search':
      return <SearchView />;
    case 'scm':
      return <SourceControlView />;
    case 'claude':
      return <ClaudeView />;
    case 'extensions':
      return <ExtensionsView />;
    case 'appearance':
      return <AppearanceView />;
  }
}

const STEP = 16;

export function Sidebar() {
  const visible = useStore((s) => s.sidebarVisible);
  const view = useStore((s) => s.activeView);
  const width = useStore((s) => s.sidebarWidth);
  const setWidth = useStore((s) => s.setSidebarWidth);
  const showView = useStore((s) => s.showView);
  const toggleSidebar = useStore((s) => s.toggleSidebar);
  const [dragging, setDragging] = useState(false);
  const startRef = useRef({ x: 0, w: 0 });
  const activePath = useStore((s) => s.activeTab()?.path);

  // On phones the sidebar covers the editor, so close it once a file opens.
  const lastPath = useRef(activePath);
  useEffect(() => {
    if (activePath && activePath !== lastPath.current && window.matchMedia('(max-width: 600px)').matches && useStore.getState().sidebarVisible) {
      useStore.getState().toggleSidebar();
    }
    lastPath.current = activePath;
  }, [activePath]);

  if (!visible) return null;
  const title = VIEWS.find((v) => v.view === view)?.title ?? '';

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    startRef.current = { x: e.clientX, w: width };
    setDragging(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (dragging) setWidth(startRef.current.w + e.clientX - startRef.current.x);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') setWidth(width - STEP);
    else if (e.key === 'ArrowRight') setWidth(width + STEP);
    else if (e.key === 'Home') setWidth(180);
    else if (e.key === 'End') setWidth(600);
    else return;
    e.preventDefault();
  };

  return (
    <>
      <aside
        aria-label={title}
        className="pane flex shrink-0 flex-col max-[600px]:absolute max-[600px]:inset-2 max-[600px]:z-20 max-[600px]:w-auto! max-[600px]:raise-lg"
        style={{ width }}
      >
        <header className="flex min-h-12 shrink-0 items-center gap-2 pr-2 pl-4">
          <h2 className="section-label min-w-0 flex-1">{title}</h2>
          <IconButton label="Close sidebar" onClick={toggleSidebar} className="min-[601px]:hidden">
            <X className="h-4 w-4" />
          </IconButton>
        </header>
        <div role="tablist" aria-label="Views" className="flex shrink-0 gap-1 px-4 pb-2 min-[601px]:hidden">
          {VIEWS.map(({ view: v, title: t, Icon }) => (
            <button key={v} type="button" role="tab" aria-selected={v === view} aria-label={t} title={t} className="rail-btn" aria-pressed={v === view} onClick={() => showView(v)}>
              <Icon className="h-5 w-5" strokeWidth={1.75} />
            </button>
          ))}
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          <View view={view} />
        </div>
      </aside>
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        aria-valuemin={180}
        aria-valuemax={600}
        aria-valuenow={width}
        data-dragging={dragging || undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => setDragging(false)}
        onKeyDown={onKeyDown}
        className="gutter max-[600px]:hidden"
      />
    </>
  );
}
