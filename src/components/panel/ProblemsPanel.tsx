import { AlertTriangle, CheckCircle2, ChevronRight, Info, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useStore } from '../../store';
import { FileIcon } from '../../lib/fileIcon';
import { basename, dirname } from '../../lib/path';

const SEV = {
  error: { Icon: XCircle, color: 'var(--mc-danger)' },
  warning: { Icon: AlertTriangle, color: 'var(--mc-warning)' },
  info: { Icon: Info, color: 'var(--mc-accent)' },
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
      <div className="flex items-center gap-2 px-4 py-3 text-[12.5px] text-muted">
        <CheckCircle2 className="h-4 w-4 text-success" /> No problems have been detected in the workspace.
      </div>
    );

  return (
    <div className="h-full overflow-auto py-1 text-[12.5px]">
      {byFile.map(([path, list]) => (
        <div key={path}>
          <button className="flex h-[22px] w-full items-center gap-1.5 px-2 text-left hover:bg-hover" onClick={() => setCollapsed((c) => ({ ...c, [path]: !c[path] }))}>
            <motion.span animate={{ rotate: collapsed[path] ? 0 : 90 }} className="flex">
              <ChevronRight className="h-3.5 w-3.5 text-muted" />
            </motion.span>
            <FileIcon path={path} className="h-3.5 w-3.5" />
            <span className="text-fg">{basename(path)}</span>
            <span className="text-[11px] text-muted">{dirname(path)}</span>
            <span className="rounded-full bg-surface-2 px-1.5 text-[10px] text-muted">{list.length}</span>
          </button>
          {!collapsed[path] &&
            list.map((p, i) => {
              const { Icon, color } = SEV[p.severity];
              return (
                <button
                  key={i}
                  className="flex min-h-[22px] w-full items-start gap-2 py-0.5 pr-3 pl-9 text-left hover:bg-hover"
                  onClick={() => void useStore.getState().openAt(p.path, p.line, p.col)}
                >
                  <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color }} />
                  <span className="text-fg/90">{p.message}</span>
                  <span className="shrink-0 text-[11px] whitespace-nowrap text-muted">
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
