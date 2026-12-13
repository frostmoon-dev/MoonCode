import { AlertTriangle, CheckCircle2, ChevronRight, Info, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useStore } from '../../store';
import { FileIcon } from '../../lib/fileIcon';
import { basename, dirname } from '../../lib/path';

const SEV = {
  error: { Icon: XCircle, color: 'var(--danger)' },
  warning: { Icon: AlertTriangle, color: 'var(--spark)' },
  info: { Icon: Info, color: 'var(--accent)' },
};

export function ProblemsPanel() {
  const problems = useStore((s) => s.problems);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const byFile = useMemo(() => {
    const m = new Map<string, typeof problems>();
    for (const p of problems) {
      if (!m.has(p.path)) m.set(p.path, []);
      m.get(p.path)!.push(p);
    }
    return [...m];
  }, [problems]);

  if (!problems.length)
    return (
      <div className="flex items-center gap-2 px-4 py-3 text-[length:var(--t-ui)] text-narration">
        <CheckCircle2 className="h-4 w-4 text-ok" /> No problems found in the workspace.
      </div>
    );

  return (
    <div className="h-full overflow-auto py-2 text-[length:var(--t-ui)]">
      {byFile.map(([path, list]) => (
        <div key={path}>
          <button className="row w-[calc(100%-16px)]! text-left" onClick={() => setCollapsed((c) => ({ ...c, [path]: !c[path] }))}>
            <ChevronRight className={`h-4 w-4 shrink-0 text-muted ${collapsed[path] ? '' : 'rotate-90'}`} />
            <FileIcon path={path} className="h-4 w-4" />
            <span className="text-ink">{basename(path)}</span>
            <span className="text-[length:var(--t-xs)] text-muted">{dirname(path)}</span>
            <span className="num rounded-full bg-fill px-2 text-[11px] text-muted">{list.length}</span>
          </button>
          {!collapsed[path] &&
            list.map((p, i) => {
              const { Icon, color } = SEV[p.severity];
              return (
                <button
                  key={i}
                  className="mx-2 flex min-h-8 w-[calc(100%-16px)] items-start gap-2 rounded-[var(--r-sm)] py-1 pr-3 pl-8 text-left hover:bg-fill"
                  onClick={() => void useStore.getState().openAt(p.path, p.line, p.col)}
                >
                  <Icon className="mt-1 h-4 w-4 shrink-0" style={{ color }} />
                  <span className="text-ink">{p.message}</span>
                  <span className="num ml-auto shrink-0 text-right text-[length:var(--t-xs)] whitespace-nowrap text-muted">
                    {p.source ?? 'ts'}
                    {p.code ? `(${p.code})` : ''} [Ln {p.line}, Col {p.col}]
                  </span>
                </button>
              );
            })}
        </div>
      ))}
    </div>
  );
}
