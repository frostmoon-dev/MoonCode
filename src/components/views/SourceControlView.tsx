import { ArrowDownToLine, ArrowUpFromLine, Check, GitBranch, GitCompareArrows, Undo2 } from 'lucide-react';
import { useId, useState } from 'react';
import { useStore } from '../../store';
import { useChanges } from '../../hooks';
import { FileIcon } from '../../lib/fileIcon';
import { basename, dirname } from '../../lib/path';
import type { Change } from '../../lib/scm';
import { IconButton } from '../ui/IconButton';

const STATUS = {
  M: { label: 'Modified', cls: 'spark' },
  A: { label: 'New', cls: 'text-ok' },
  D: { label: 'Deleted', cls: 'text-danger' },
};

async function discard(change: Change) {
  const st = useStore.getState();
  const ok = await st.confirm({
    title: `Discard changes in ${basename(change.path)}?`,
    message: change.status === 'A' ? 'This new file will be deleted.' : 'The file goes back to its last committed content.',
    confirmLabel: 'Discard',
    danger: true,
  });
  if (ok) await st.discardChange(change);
}

/** Name and email that go into commits. Asked once, kept on this device. */
function AuthorForm() {
  const author = useStore((s) => s.author);
  const [editing, setEditing] = useState(!author);
  const [name, setName] = useState(author?.name ?? '');
  const [email, setEmail] = useState(author?.email ?? '');
  const nameId = useId();
  const emailId = useId();

  if (!editing && author)
    return (
      <p className="hint mb-3 flex items-center gap-1">
        <span className="min-w-0 truncate">
          Committing as <span className="text-narration">{author.name}</span>
        </span>
        <button type="button" className="btn-quiet shrink-0 rounded-[var(--r-pill)] px-2 py-1 text-accent underline-offset-2 hover:underline" onClick={() => setEditing(true)}>
          Change
        </button>
      </p>
    );

  const valid = name.trim() && /^\S+@\S+$/.test(email.trim());
  return (
    <form
      className="mb-4 grid gap-3 rounded-[var(--r-md)] bg-nm-concave p-4 recess-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        useStore.getState().setAuthor({ name: name.trim(), email: email.trim() });
        setEditing(false);
      }}
    >
      <p className="text-[length:var(--t-sm)] text-narration">Who should commits say they’re from? Use the email on your git account so they link to you.</p>
      <div className="field">
        <label htmlFor={nameId}>Name</label>
        <input id={nameId} value={name} autoComplete="name" onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor={emailId}>Email</label>
        <input id={emailId} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <button type="submit" className="btn btn-sm" disabled={!valid}>
        Save
      </button>
    </form>
  );
}

/** Branch, pull and push for a cloned repository. */
function GitBar() {
  const git = useStore((s) => s.git);
  const busy = useStore((s) => s.gitBusy);
  const st = useStore.getState;
  if (!git) return null;
  return (
    <div className="mb-4 flex items-center gap-2">
      <span className="chip h-8! max-w-[45%] min-w-0 gap-1.5 text-ink!" title={`Branch ${git.branch}`}>
        <GitBranch className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{git.branch}</span>
      </span>
      <span className="flex-1" />
      <button type="button" className="btn btn-sm px-3!" disabled={!!busy} onClick={() => void st().gitPull()} title="Get new commits from the remote">
        <ArrowDownToLine className={`h-4 w-4 ${busy === 'pull' ? 'animate-pulse' : ''}`} /> Pull
      </button>
      <button
        type="button"
        className={`btn btn-sm px-3! ${git.ahead ? 'btn-primary' : ''}`}
        disabled={!!busy}
        onClick={() => void st().gitPush()}
        title={git.ahead ? `Send ${git.ahead} commit${git.ahead > 1 ? 's' : ''} to the remote` : 'Nothing to push yet'}
      >
        <ArrowUpFromLine className={`h-4 w-4 ${busy === 'push' ? 'animate-pulse' : ''}`} /> Push
        {git.ahead > 0 && <span className="num">{git.ahead}</span>}
      </button>
    </div>
  );
}

export function SourceControlView() {
  const changes = useChanges();
  const [message, setMessage] = useState('');
  const st = useStore.getState;

  const isGit = useStore((s) => s.workspace?.kind === 'git');
  const author = useStore((s) => s.author);
  const busy = useStore((s) => s.gitBusy);
  const canCommit = changes.length > 0 && (!isGit || (!!author && !!message.trim() && !busy));

  const commit = async () => {
    if (!canCommit) return;
    if (isGit) {
      if (await st().gitCommit(message)) setMessage('');
      return;
    }
    await st().saveAll();
    st().commitAll();
    st().log('info', `Committed ${changes.length} change(s): ${message || '(no message)'}`);
    st().toast('success', 'Changes committed', message ? `“${message}”` : `${changes.length} file(s) snapshotted as the new baseline.`);
    setMessage('');
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-5 pb-4">
        {isGit && <GitBar />}
        {isGit && <AuthorForm />}
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void commit();
            }
          }}
          rows={2}
          placeholder={isGit ? 'What did you change?' : 'Commit message (Ctrl+Enter to commit)'}
          aria-label="Commit message"
          className="resize-none"
        />
        <button type="button" disabled={!canCommit} onClick={() => void commit()} className="btn btn-primary mt-3 w-full">
          <Check className="h-4 w-4" /> {busy === 'commit' ? 'Committing…' : 'Commit'}
        </button>
        <p className="hint mt-3 leading-snug">
          {isGit
            ? 'Commits stay on this device until you push. Saved files are included; unsaved edits are saved first.'
            : 'Committing saves every file as the new starting point for diffs. This history lives in your browser.'}
        </p>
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
              <span className="touch-show hidden items-center group-focus-within:flex group-hover:flex" onClick={(e) => e.stopPropagation()}>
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
