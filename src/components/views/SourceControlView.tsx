import { Check, GitCompareArrows, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../../store';
import { useChanges } from '../../hooks';
import { FileIcon } from '../../lib/fileIcon';
import { basename, dirname } from '../../lib/path';
import type { Change } from '../../lib/scm';
import { IconButton } from '../ui/IconButton';

const STATUS = {
  M: { label: 'Modified', cls: 'spark' },
  A: { label: 'Untracked', cls: 'text-ok' },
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
      <div className="px-5 pb-4">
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
          placeholder="Commit message (Ctrl+Enter to commit)"
          aria-label="Commit message"
          className="resize-none"
        />
        <button type="button" disabled={!changes.length} onClick={commit} className="btn btn-primary mt-3 w-full">
          <Check className="h-4 w-4" /> Commit
        </button>
        <p className="hint mt-3 leading-snug">Committing saves every file as the new starting point for diffs. This history lives in your browser.</p>
      </div>

      <h3 className="section-label mx-5 mb-2 font-[family-name:var(--font)]!">
        Changes <span className="num tracking-normal">{changes.length}</span>
      </h3>
      <ul className="min-h-0 flex-1 overflow-auto pb-4">
          {changes.map((c) => (
            <li
              key={c.path}
              className="row group pl-3"
              onClick={() => (c.status === 'D' ? undefined : void st().openFile(c.path, { kind: 'diff' }))}
              title={`${c.path} · ${STATUS[c.status].label}`}
            >
              <FileIcon path={c.path} />
              <span className={`truncate ${c.status === 'D' ? 'text-muted line-through' : 'text-ink'}`}>{basename(c.path)}</span>
              <span className="truncate text-[length:var(--t-xs)] text-muted">{dirname(c.path)}</span>
              <span className="flex-1" />
              <span className="hidden items-center group-focus-within:flex group-hover:flex" onClick={(e) => e.stopPropagation()}>
                {c.status !== 'D' && (
                  <IconButton label="Open changes (diff)" onClick={() => void st().openFile(c.path, { kind: 'diff' })}>
                    <GitCompareArrows className="h-3.5 w-3.5" />
                  </IconButton>
                )}
                <IconButton label="Discard changes" onClick={() => void discard(c)}>
                  <Undo2 className="h-3.5 w-3.5" />
                </IconButton>
              </span>
              <span className={`num w-3 shrink-0 text-center text-[11px] font-semibold ${STATUS[c.status].cls}`}>{c.status === 'A' ? 'U' : c.status}</span>
            </li>
          ))}
        {changes.length === 0 && <li className="hint px-5 py-2">No changes yet. Edit and save a file to see it here.</li>}
      </ul>
    </div>
  );
}
