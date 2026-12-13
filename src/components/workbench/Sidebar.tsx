import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import { useStore, type SidebarView } from '../../store';
import { ExplorerView } from '../views/ExplorerView';
import { SearchView } from '../views/SearchView';
import { SourceControlView } from '../views/SourceControlView';
import { ExtensionsView } from '../views/ExtensionsView';
import { FlairView } from '../views/FlairView';

const TITLES: Record<SidebarView, string> = {
  explorer: 'Explorer',
  search: 'Search',
  scm: 'Source Control',
  extensions: 'Extensions',
  flair: 'Theme & Flair',
};

function View({ view }: { view: SidebarView }) {
  switch (view) {
    case 'explorer':
      return <ExplorerView />;
    case 'search':
      return <SearchView />;
    case 'scm':
      return <SourceControlView />;
    case 'extensions':
      return <ExtensionsView />;
    case 'flair':
      return <FlairView />;
  }
}

export function Sidebar() {
  const visible = useStore((s) => s.sidebarVisible);
  const view = useStore((s) => s.activeView);
  const width = useStore((s) => s.sidebarWidth);
  const setWidth = useStore((s) => s.setSidebarWidth);
  const [dragging, setDragging] = useState(false);
  const startRef = useRef({ x: 0, w: 0 });

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    startRef.current = { x: e.clientX, w: width };
    setDragging(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (dragging) setWidth(startRef.current.w + e.clientX - startRef.current.x);
  };

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.aside
          key="sidebar"
          aria-label={TITLES[view]}
          className="glass relative z-[5] shrink-0 overflow-hidden border-r border-line bg-surface"
          initial={{ width: 0, opacity: 0 }}
          animate={{ width, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={dragging ? { duration: 0 } : undefined}
        >
          <div className="flex h-full flex-col" style={{ width }}>
            <header className="flex h-9 shrink-0 items-center px-4 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">{TITLES[view]}</header>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={view}
                className="flex min-h-0 flex-1 flex-col"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ duration: 0.12 }}
              >
                <View view={view} />
              </motion.div>
            </AnimatePresence>
          </div>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={() => setDragging(false)}
            className={`absolute top-0 right-0 z-10 h-full w-1 cursor-col-resize transition-colors hover:bg-accent/60 ${dragging ? 'bg-accent' : ''}`}
          />
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
