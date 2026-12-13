import { AnimatePresence, motion } from 'motion/react';
import { Check, GitCompareArrows, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../../store';
import { useChanges } from '../../hooks';
import { FileIcon } from '../../lib/fileIcon';
import { basename, dirname } from '../../lib/path';
import type { Change } from '../../lib/scm';
import { IconButton } from '../ui/IconButton';

const STATUS = {
  M: { label: 'Modified', cls: 'text-warning' },
  A: { label: 'Untracked', cls: 'text-success' },
  D: { label: 'Deleted', cls: 'text-danger' },
};

async function discard(change: Change) {
  const st = useStore.getState();
  const ok = await st.confirm({
    title: `Discard changes in ${basename(change.path)}?`,
    message: change.status === 'A' ? 'This untracked file will be deleted.' : 'The file goes back to its last committed content.',
    confirmLabel: 'Discard',
    danger: true,
  });
  if (!ok) return;
  const base = st.baseline[change.path];
  if (change.status === 'A') await st.deleteEntry(change.path);
  else if (change.status === 'D') {
    const path = await st.createEntry(dirname(change.path), basename(change.path), 'file');
    if (path) {
      st.setContent(path, base);
      await st.saveFile(path);
    }
  } else {
    st.setContent(change.path, base);
    await st.saveFile(change.path);
  }
}

export function SourceControlView() {
  const changes = useChanges();
  const [message, setMessage] = useState('');
  const st = useStore.getState;

  const commit = async () => {
    await st().saveAll();
    st().commitAll();
    st().log('info', `Committed ${changes.length} change(s): ${message || '(no message)'}`);
    st().toast('success', 'Changes committed', message ? `“${message}”` : `${changes.length} file(s) snapshotted as the new baseline.`);
    setMessage('');
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-3 pb-3">
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && changes.length) {
              e.preventDefault();
              void commit();
            }
          }}
          rows={2}
          placeholder="Message (Ctrl+Enter to commit)"
          aria-label="Commit message"
          className="w-full resize-none rounded-md border border-line bg-canvas/60 px-2 py-1.5 text-[13px] text-fg outline-none placeholder:text-muted focus:border-accent"
        />
        <motion.button
          whileTap={{ scale: 0.97 }}
          disabled={!changes.length}
          onClick={commit}
          className="mt-1.5 flex h-7 w-full items-center justify-center gap-1.5 rounded-md bg-accent text-[12.5px] font-medium text-accent-fg transition hover:brightness-110 disabled:opacity-40"
        >
          <Check className="h-3.5 w-3.5" /> Commit
        </motion.button>
        <p className="mt-2 text-[11px] leading-snug text-muted">
          A lightweight, in-browser history: committing snapshots every saved file as the new baseline for diffs.
        </p>
      </div>

      <div className="flex h-6 items-center px-3 text-[11px] font-bold tracking-wide text-fg/80 uppercase">
        Changes
        <span className="ml-2 rounded-full bg-surface-2 px-1.5 text-[10px] font-normal text-muted">{changes.length}</span>
      </div>
      <ul className="min-h-0 flex-1 overflow-auto pb-4">
        <AnimatePresence initial={false}>
          {changes.map((c) => (
            <motion.li
              key={c.path}
              layout
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, height: 0 }}
              className="group flex h-[22px] cursor-pointer items-center gap-1.5 pr-2 pl-4 text-[13px] hover:bg-hover"
              onClick={() => (c.status === 'D' ? undefined : void st().openFile(c.path, { kind: 'diff' }))}
              title={`${c.path} · ${STATUS[c.status].label}`}
            >
              <FileIcon path={c.path} />
              <span className={`truncate ${c.status === 'D' ? 'text-muted line-through' : 'text-fg'}`}>{basename(c.path)}</span>
              <span className="truncate text-[11px] text-muted">{dirname(c.path)}</span>
              <span className="flex-1" />
              <span className="hidden items-center group-hover:flex" onClick={(e) => e.stopPropagation()}>
                {c.status !== 'D' && (
                  <IconButton label="Open Changes (Diff)" onClick={() => void st().openFile(c.path, { kind: 'diff' })}>
                    <GitCompareArrows className="h-3.5 w-3.5" />
                  </IconButton>
                )}
                <IconButton label="Discard Changes" onClick={() => void discard(c)}>
                  <Undo2 className="h-3.5 w-3.5" />
                </IconButton>
              </span>
              <span className={`w-3 text-center font-mono text-[11px] font-semibold ${STATUS[c.status].cls}`}>{c.status === 'A' ? 'U' : c.status}</span>
            </motion.li>
          ))}
        </AnimatePresence>
        {changes.length === 0 && <li className="px-4 py-2 text-xs text-muted">No changes. Edit a file to see it here.</li>}
      </ul>
    </div>
  );
}
