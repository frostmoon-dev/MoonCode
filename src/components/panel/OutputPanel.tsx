import { useEffect, useRef } from 'react';
import { useStore } from '../../store';

const LEVEL = { info: 'text-muted', warn: 'spark', error: 'text-danger' };

export function OutputPanel() {
  const output = useStore((s) => s.output);
  const endRef = useRef<HTMLDivElement>(null);
  // Braces matter: newer browsers return a Promise from scrollIntoView, which React would take as a cleanup.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [output.length]);

  return (
    <div className="h-full overflow-auto px-4 py-2 font-mono text-[length:var(--t-sm)] leading-relaxed">
      {output.length === 0 && <p className="text-muted">No output yet.</p>}
      {output.map((l, i) => (
        <div key={i} className="flex gap-3">
          <span className="num w-20 shrink-0 text-right text-muted">{new Date(l.time).toLocaleTimeString()}</span>
          <span className={`w-10 shrink-0 uppercase ${LEVEL[l.level]}`}>{l.level}</span>
          <span className="break-all text-ink">{l.text}</span>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
}
