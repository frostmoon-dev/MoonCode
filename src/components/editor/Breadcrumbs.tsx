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
    <nav aria-label="Breadcrumbs" className="flex h-7 shrink-0 items-center gap-0.5 overflow-hidden px-4 text-[length:var(--t-sm)] text-muted">
      {parts.map((p, i) => {
        const last = i === parts.length - 1;
        return (
          <Fragment key={i}>
            {i > 0 && <ChevronRight className="h-3 w-3 shrink-0 opacity-60" />}
            <button
              type="button"
              onClick={() => reveal(i)}
              className={`flex shrink-0 items-center gap-1 rounded-[var(--r-pill)] px-1.5 hover:bg-fill hover:text-ink ${last ? 'text-narration' : ''}`}
            >
              {last ? <FileIcon path={path} className="h-3.5 w-3.5" /> : <FolderIcon open className="h-3.5 w-3.5" />}
              {p}
            </button>
          </Fragment>
        );
      })}
      {kind === 'diff' && <span className="spark-pill ml-2 shrink-0 py-0! text-[length:var(--t-xs)]!">Last commit ↔ your changes</span>}
    </nav>
  );
}
