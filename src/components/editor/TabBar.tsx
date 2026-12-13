import { motion } from 'motion/react';
import { Columns2, GitCompareArrows, Rows2, X } from 'lucide-react';
import { useState } from 'react';
import { useStore, type EditorGroup, type Tab } from '../../store';
import { useIsDirty } from '../../hooks';
import { FileIcon } from '../../lib/fileIcon';
import { basename } from '../../lib/path';
import { IconButton } from '../ui/IconButton';
import { formatKeys } from '../../lib/platform';

function TabItem({ tab, group, active, groupActive, index, onDragStart, onDrop }: {
  tab: Tab;
  group: EditorGroup;
  active: boolean;
  groupActive: boolean;
  index: number;
  onDragStart: (i: number) => void;
  onDrop: (i: number) => void;
}) {
  const dirty = useIsDirty(tab.path);
  const setActive = useStore((s) => s.setActiveTab);
  const close = useStore((s) => s.closeTab);
  const [over, setOver] = useState(false);
  const name = basename(tab.path);

  return (
    <div
      role="tab"
      aria-selected={active}
      draggable
      onDragStart={() => onDragStart(index)}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={() => {
        setOver(false);
        onDrop(index);
      }}
      onMouseDown={(e) => {
        if (e.button === 1) {
          e.preventDefault();
          close(group.id, tab.id);
        }
      }}
      onClick={() => setActive(group.id, tab.id)}
      title={tab.kind === 'diff' ? `${tab.path} (Last commit ↔ Working tree)` : tab.path}
      className={`group relative flex h-full shrink-0 cursor-pointer items-center gap-1.5 border-r border-line pr-1.5 pl-3 text-[12.5px] transition-colors ${
        active ? 'bg-canvas/70 text-fg' : 'text-muted hover:bg-hover hover:text-fg'
      } ${over ? 'shadow-[inset_2px_0_0_var(--mc-accent)]' : ''}`}
    >
      {active && (
        <motion.span
          layoutId={`tab-underline-${group.id}`}
          className={`absolute inset-x-0 top-0 h-[2px] ${groupActive ? 'bg-accent shadow-[0_0_8px_var(--mc-accent)]' : 'bg-muted/60'}`}
        />
      )}
      {tab.kind === 'diff' ? <GitCompareArrows className="h-3.5 w-3.5 text-warning" /> : <FileIcon path={tab.path} className="h-3.5 w-3.5" />}
      <span className={`max-w-[180px] truncate ${tab.kind === 'diff' ? 'italic' : ''}`}>
        {name}
        {tab.kind === 'diff' && <span className="text-muted"> (diff)</span>}
      </span>
      <button
        type="button"
        aria-label={`Close ${name}`}
        onClick={(e) => {
          e.stopPropagation();
          close(group.id, tab.id);
        }}
        className="relative flex h-5 w-5 items-center justify-center rounded text-muted hover:bg-hover hover:text-fg"
      >
        {dirty && tab.kind === 'file' ? (
          <>
            <span className="h-2 w-2 rounded-full bg-fg/80 group-hover:hidden" aria-label="Unsaved changes" />
            <X className="hidden h-3.5 w-3.5 group-hover:block" />
          </>
        ) : (
          <X className={`h-3.5 w-3.5 ${active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`} />
        )}
      </button>
    </div>
  );
}

export function TabBar({ group, isActive }: { group: EditorGroup; isActive: boolean }) {
  const moveTab = useStore((s) => s.moveTab);
  const split = useStore((s) => s.splitEditor);
  const closeGroup = useStore((s) => s.closeGroup);
  const multi = useStore((s) => s.groups.length > 1);
  const [dragFrom, setDragFrom] = useState<number | null>(null);

  return (
    <div className="glass flex h-9 shrink-0 items-stretch border-b border-line bg-surface-2">
      <div role="tablist" className="flex min-w-0 flex-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
        {group.tabs.map((t, i) => (
          <TabItem
            key={t.id}
            tab={t}
            group={group}
            index={i}
            active={t.id === group.activeTabId}
            groupActive={isActive}
            onDragStart={setDragFrom}
            onDrop={(to) => {
              if (dragFrom !== null && dragFrom !== to) moveTab(group.id, dragFrom, to);
              setDragFrom(null);
            }}
          />
        ))}
      </div>
      <div className="flex items-center gap-0.5 px-1.5">
        <IconButton label={`Split Editor Right (${formatKeys('mod+\\')})`} onClick={() => split('horizontal')}>
          <Columns2 className="h-4 w-4" />
        </IconButton>
        <IconButton label={`Split Editor Down (${formatKeys('mod+alt+\\')})`} onClick={() => split('vertical')}>
          <Rows2 className="h-4 w-4" />
        </IconButton>
        {multi && (
          <IconButton label="Close Group" onClick={() => closeGroup(group.id)}>
            <X className="h-4 w-4" />
          </IconButton>
        )}
      </div>
    </div>
  );
}
