import { motion } from 'motion/react';
import { ChevronDown, ListX, RefreshCw, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useStore, type PanelTab } from '../../store';
import { IconButton } from '../ui/IconButton';
import { TerminalPanel } from './TerminalPanel';
import { ProblemsPanel } from './ProblemsPanel';
import { OutputPanel } from './OutputPanel';
import { terminalBridge } from '../../terminal/bridge';

const TABS: { id: PanelTab; label: string }[] = [
  { id: 'problems', label: 'Problems' },
  { id: 'output', label: 'Output' },
  { id: 'terminal', label: 'Terminal' },
];

/** Bottom drawer. Stays mounted while hidden so the terminal session survives. */
export function BottomPanel() {
  const visible = useStore((s) => s.panelVisible);
  const tab = useStore((s) => s.panelTab);
  const height = useStore((s) => s.panelHeight);
  const problems = useStore((s) => s.problems.length);
  const { showPanel, togglePanel, setPanelHeight, clearOutput } = useStore.getState();
  const [dragging, setDragging] = useState(false);
  const start = useRef({ y: 0, h: 0 });

  return (
    <motion.div
      className="glass relative shrink-0 overflow-hidden border-t border-line bg-surface"
      initial={false}
      animate={{ height: visible ? height : 0 }}
      transition={dragging ? { duration: 0 } : undefined}
      aria-hidden={!visible}
    >
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize panel"
        className={`absolute inset-x-0 top-0 z-10 h-1 cursor-row-resize transition-colors hover:bg-accent/60 ${dragging ? 'bg-accent' : ''}`}
        onPointerDown={(e) => {
          e.preventDefault();
          start.current = { y: e.clientY, h: height };
          setDragging(true);
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => dragging && setPanelHeight(start.current.h - (e.clientY - start.current.y))}
        onPointerUp={() => setDragging(false)}
      />
      <div className="flex flex-col" style={{ height }}>
        <div className="flex h-9 shrink-0 items-center gap-1 px-3">
          <div role="tablist" className="flex h-full items-stretch gap-3">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => showPanel(t.id)}
                className={`relative flex items-center gap-1.5 px-0.5 text-[11px] font-medium tracking-wide uppercase transition-colors ${tab === t.id ? 'text-fg' : 'text-muted hover:text-fg'}`}
              >
                {t.label}
                {t.id === 'problems' && problems > 0 && <span className="rounded-full bg-accent/20 px-1.5 text-[10px] text-accent">{problems}</span>}
                {tab === t.id && <motion.span layoutId="panel-tab-underline" className="absolute inset-x-0 bottom-1.5 h-px bg-accent" />}
              </button>
            ))}
          </div>
          <div className="flex-1" />
          {tab === 'terminal' && (
            <>
              <IconButton label="Reconnect to Local Shell" onClick={() => terminalBridge.reconnect()}>
                <RefreshCw className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton label="Clear Terminal" onClick={() => terminalBridge.clear()}>
                <Trash2 className="h-3.5 w-3.5" />
              </IconButton>
            </>
          )}
          {tab === 'output' && (
            <IconButton label="Clear Output" onClick={clearOutput}>
              <ListX className="h-4 w-4" />
            </IconButton>
          )}
          <IconButton label="Hide Panel" onClick={() => togglePanel()}>
            <ChevronDown className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="relative min-h-0 flex-1">
          <div className={`absolute inset-0 ${tab === 'terminal' ? '' : 'invisible'}`}>
            <TerminalPanel visible={visible && tab === 'terminal'} />
          </div>
          {tab === 'problems' && (
            <div className="absolute inset-0">
              <ProblemsPanel />
            </div>
          )}
          {tab === 'output' && (
            <div className="absolute inset-0">
              <OutputPanel />
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
