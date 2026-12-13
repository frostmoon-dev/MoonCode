import { Columns2, GitCompareArrows, Rows2, X } from 'lucide-react';
import { motion } from 'motion/react';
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
      tabIndex={active ? 0 : -1}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setActive(group.id, tab.id);
        }
      }}
      title={tab.kind === 'diff' ? `${tab.path} (last commit compared with your changes)` : tab.path}
      className={`ed-tab group ${over ? 'outline-2 outline-accent outline-dashed' : ''}`}
    >
      {active && groupActive && (
        <motion.span
          layoutId={`tab-active-${group.id}`}
          transition={{ type: 'spring', stiffness: 520, damping: 38, mass: 0.5 }}
          aria-hidden
          className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-accent"
        />
      )}
      {tab.kind === 'diff' ? <GitCompareArrows className="h-4 w-4 shrink-0 text-accent" /> : <FileIcon path={tab.path} className="h-4 w-4 shrink-0" />}
      <span className={`min-w-0 truncate ${tab.kind === 'diff' ? 'italic' : ''}`}>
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
        className="icon-btn tab-close"
      >
        {dirty && tab.kind === 'file' ? (
          <>
            <span className="h-2 w-2 rounded-full bg-ink/80 group-hover:hidden" aria-label="Unsaved changes" />
            <X className="hidden h-4 w-4 group-hover:block" />
          </>
        ) : (
          <X className={`h-4 w-4 ${active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100'}`} />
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
    <div className="flex min-h-12 shrink-0 items-center gap-2 pr-2 pl-3">
      <div
        role="tablist"
        aria-label="Open files"
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overflow-y-hidden px-1 py-2 [scrollbar-width:none]"
        onKeyDown={(e) => {
          const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!d || !group.tabs.length) return;
          e.preventDefault();
          const i = group.tabs.findIndex((t) => t.id === group.activeTabId);
          const next = group.tabs[(i + d + group.tabs.length) % group.tabs.length];
          useStore.getState().setActiveTab(group.id, next.id);
          requestAnimationFrame(() => (e.currentTarget?.querySelector('[role="tab"][aria-selected="true"]') as HTMLElement | null)?.focus());
        }}
      >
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
      <div className="flex items-center gap-1 max-[600px]:hidden">
        <IconButton label={`Split editor right (${formatKeys('mod+\\')})`} onClick={() => split('horizontal')}>
          <Columns2 className="h-4 w-4" />
        </IconButton>
        <IconButton label={`Split editor down (${formatKeys('mod+alt+\\')})`} onClick={() => split('vertical')}>
          <Rows2 className="h-4 w-4" />
        </IconButton>
        {multi && (
          <IconButton label="Close group" onClick={() => closeGroup(group.id)}>
            <X className="h-4 w-4" />
          </IconButton>
        )}
      </div>
    </div>
  );
}
