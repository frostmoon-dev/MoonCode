import { ChevronRight } from 'lucide-react';
import { Fragment } from 'react';
import { useStore } from '../../store';
import { FileIcon, FolderIcon } from '../../lib/fileIcon';
import type { TabKind } from '../../store/types';

export function Breadcrumbs({ path, kind }: { path: string; kind: TabKind }) {
  const parts = path.split('/');

  const reveal = (upto: number) => {
    const st = useStore.getState();
    for (let i = 1; i <= upto + 1; i++) st.toggleExpanded(parts.slice(0, i).join('/'), true);
    useStore.setState({ selectedPath: parts.slice(0, upto + 1).join('/'), activeView: 'explorer', sidebarVisible: true });
  };

  return (
    <nav aria-label="Breadcrumbs" className="flex min-h-8 shrink-0 items-center gap-1 overflow-x-auto border-t border-line-quiet px-3 py-1 text-[length:var(--t-sm)] text-muted [scrollbar-width:none]">
      {parts.map((p, i) => {
        const last = i === parts.length - 1;
        return (
          <Fragment key={i}>
            {i > 0 && <ChevronRight className="h-4 w-4 shrink-0 opacity-60" />}
            <button
              type="button"
              onClick={() => reveal(i)}
              className={`crumb-btn flex shrink-0 items-center gap-1 rounded-[var(--r-pill)] px-1 hover:bg-fill hover:text-ink ${last ? 'text-narration' : ''}`}
            >
              {last ? <FileIcon path={path} className="h-4 w-4" /> : <FolderIcon open className="h-4 w-4" />}
              {p}
            </button>
          </Fragment>
        );
      })}
      {kind === 'diff' && <span className="spark-pill ml-2 shrink-0 py-0! text-[length:var(--t-xs)]!">Last commit ↔ your changes</span>}
    </nav>
  );
}
