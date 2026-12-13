import { ChevronDown, ListX, RefreshCw, Trash2 } from 'lucide-react';
import { useRef, useState, type KeyboardEvent } from 'react';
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

const STEP = 24;

/** Bottom panel. Stays mounted while hidden so the terminal session survives. */
export function BottomPanel() {
  const visible = useStore((s) => s.panelVisible);
  const tab = useStore((s) => s.panelTab);
  const height = useStore((s) => s.panelHeight);
  const problems = useStore((s) => s.problems.length);
  const { showPanel, togglePanel, setPanelHeight, clearOutput } = useStore.getState();
  const [dragging, setDragging] = useState(false);
  const start = useRef({ y: 0, h: 0 });

  const onSeparatorKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowUp') setPanelHeight(height + STEP);
    else if (e.key === 'ArrowDown') setPanelHeight(height - STEP);
    else return;
    e.preventDefault();
  };

  // Tablist keys: left and right move between tabs.
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const i = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(i + d + TABS.length) % TABS.length].id;
    showPanel(next);
    (e.currentTarget.querySelector(`#panel-tab-${next}`) as HTMLElement | null)?.focus();
  };

  return (
    <>
      <div
        role="separator"
        tabIndex={visible ? 0 : -1}
        hidden={!visible}
        aria-orientation="horizontal"
        aria-label="Resize panel"
        aria-valuenow={height}
        data-dragging={dragging || undefined}
        className="gutter -my-2 h-2 w-auto! cursor-row-resize! after:h-1! after:w-10!"
        onPointerDown={(e) => {
          e.preventDefault();
          start.current = { y: e.clientY, h: height };
          setDragging(true);
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => dragging && setPanelHeight(start.current.h - (e.clientY - start.current.y))}
        onPointerUp={() => setDragging(false)}
        onKeyDown={onSeparatorKey}
      />
      <section aria-label="Panel" hidden={!visible} className="pane flex shrink-0 flex-col" style={{ height }}>
        <div className="flex min-h-12 shrink-0 items-center gap-1 px-2 py-2">
          <div role="tablist" aria-label="Panel views" className="segmented compact" onKeyDown={onTabKey}>
            {TABS.map((t) => (
              <button
                key={t.id}
                id={`panel-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls="panel-body"
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => showPanel(t.id)}
                className="flex items-center gap-2"
              >
                {t.label}
                {t.id === 'problems' && problems > 0 && <span className="num rounded-full bg-accent-soft px-2 text-[11px] text-accent">{problems}</span>}
              </button>
            ))}
          </div>
          <div className="flex-1" />
          {tab === 'terminal' && (
            <>
              <IconButton label="Reconnect to the local shell" onClick={() => terminalBridge.reconnect()}>
                <RefreshCw className="h-4 w-4" />
              </IconButton>
              <IconButton label="Clear terminal" onClick={() => terminalBridge.clear()}>
                <Trash2 className="h-4 w-4" />
              </IconButton>
            </>
          )}
          {tab === 'output' && (
            <IconButton label="Clear output" onClick={clearOutput}>
              <ListX className="h-4 w-4" />
            </IconButton>
          )}
          <IconButton label="Hide panel" onClick={() => togglePanel()}>
            <ChevronDown className="h-4 w-4" />
          </IconButton>
        </div>
        <div id="panel-body" role="tabpanel" aria-labelledby={`panel-tab-${tab}`} className="relative mx-2 mb-2 min-h-0 flex-1 overflow-hidden rounded-[var(--r-xs)] bg-nm-concave recess">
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
      </section>
    </>
  );
}
