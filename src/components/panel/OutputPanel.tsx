import { useEffect, useRef } from 'react';
import { useStore } from '../../store';

const LEVEL = { info: 'text-muted', warn: 'text-warning', error: 'text-danger' };

export function OutputPanel() {
  const output = useStore((s) => s.output);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => endRef.current?.scrollIntoView({ block: 'end' }), [output.length]);

  return (
    <div className="h-full overflow-auto px-4 py-2 font-mono text-[12px] leading-relaxed">
      {output.length === 0 && <p className="text-muted">No output yet.</p>}
      {output.map((l, i) => (
        <div key={i} className="flex gap-3">
          <span className="shrink-0 text-muted/70">{new Date(l.time).toLocaleTimeString()}</span>
          <span className={`w-10 shrink-0 uppercase ${LEVEL[l.level]}`}>{l.level}</span>
          <span className="break-all text-fg/90">{l.text}</span>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
}
