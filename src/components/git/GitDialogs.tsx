import { ExternalLink, FolderGit2, FolderOpen, GitBranchPlus, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useStore } from '../../store';
import { Modal } from '../ui/Modal';
import { explainGitError, parseRepoUrl, tokenHelp, uniqueName } from '../../git/url';
import { supportsFsAccess } from '../../fs/fsAccessProvider';

const PHASES: Record<string, string> = {
  'Counting objects': 'Counting files',
  'Compressing objects': 'Preparing',
  'Receiving objects': 'Downloading',
  'Resolving deltas': 'Unpacking',
  'Analyzing workdir': 'Checking files',
  'Updating workdir': 'Writing files',
};

const ago = (t: number) => {
  const d = Math.round((Date.now() - t) / 86400000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};

/** Pick a workspace: the sample, a cloned repository, or a local folder. */
function WorkspacesDialog() {
  const open = useStore((s) => s.gitDialog === 'workspaces');
  const repos = useStore((s) => s.repos);
  const workspace = useStore((s) => s.workspace);
  const st = useStore.getState;
  const close = () => st().setGitDialog(null);

  const openRepo = async (name: string) => {
    close();
    await st().openRepo(name);
  };
  const remove = async (name: string) => {
    const ok = await st().confirm({
      title: `Delete ${name} from this browser?`,
      message: 'Commits you haven’t pushed and unsaved work in it are lost. The repository online is not touched.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (ok) await st().deleteRepo(name);
  };
  const isOpen = (kind: string, name: string) => workspace?.kind === kind && workspace?.name === name;

  return (
    <Modal open={open} onClose={close} title="Workspaces" titleId="ws-title" wide>
      <p className="text-narration">Repositories you clone are kept in this browser, on this device.</p>
      <ul className="list mt-4">
        {repos.map((r) => (
          <li key={r.name}>
            <FolderGit2 className="h-5 w-5 shrink-0 text-accent" strokeWidth={1.75} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{r.name}</span>
              <span className="meta block truncate">
                {r.url.replace(/^https:\/\//, '')} · cloned {ago(r.clonedAt)}
              </span>
            </span>
            {isOpen('git', r.name) ? (
              <span className="chip h-8! text-accent!">Open</span>
            ) : (
              <button type="button" className="btn btn-sm" onClick={() => void openRepo(r.name)}>
                Open
              </button>
            )}
            <button type="button" className="icon-btn" aria-label={`Delete ${r.name} from this browser`} title="Delete from this browser" onClick={() => void remove(r.name)}>
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
        <li>
          <Sparkles className="h-5 w-5 shrink-0 text-muted" strokeWidth={1.75} />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Sample workspace</span>
            <span className="meta block">A small demo project to try things out</span>
          </span>
          {isOpen('memory', 'mooncode-sample') ? (
            <span className="chip h-8! text-accent!">Open</span>
          ) : (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                close();
                void st().initWorkspace(true);
              }}
            >
              Open
            </button>
          )}
        </li>
      </ul>
      <div className="dialog-actions flex-wrap">
        {supportsFsAccess() && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              close();
              void st().openLocalFolder();
            }}
          >
            <FolderOpen className="h-4 w-4" /> Open a folder
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={() => st().setGitDialog('clone')}>
          <GitBranchPlus className="h-4 w-4" /> Clone a repository
        </button>
      </div>
    </Modal>
  );
}

/** Paste an address, optionally a token, and clone. */
function CloneDialog() {
  const open = useStore((s) => s.gitDialog === 'clone');
  const repos = useStore((s) => s.repos);
  const st = useStore.getState;
  const urlId = useId();
  const tokenId = useId();
  const errId = useId();
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  const [full, setFull] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ phase: string; pct: number | null } | null>(null);
  const stop = useRef(false);

  useEffect(() => {
    if (open) {
      setUrl('');
      setToken('');
      setFull(false);
      setError('');
      setProgress(null);
    }
  }, [open]);

  const parsed = useMemo(() => (url.trim() ? parseRepoUrl(url) : null), [url]);
  const target = parsed && 'url' in parsed ? parsed : null;
  const name = target ? uniqueName(target.name, repos.map((r) => r.name)) : '';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const p = parseRepoUrl(url);
    if ('error' in p) {
      setError(p.error);
      return;
    }
    setError('');
    setBusy(true);
    stop.current = false;
    setProgress({ phase: 'Connecting', pct: null });
    try {
      await st().cloneRepo({
        url: p.url,
        host: p.host,
        name,
        token: token.trim() || undefined,
        fullHistory: full,
        shouldStop: () => stop.current,
        onProgress: (ev) =>
          setProgress({ phase: PHASES[ev.phase] ?? ev.phase, pct: ev.total ? Math.min(100, Math.round((ev.loaded / ev.total) * 100)) : null }),
      });
      setToken('');
      st().setGitDialog(null);
    } catch (err) {
      setError(explainGitError(err));
      setProgress(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={() => st().setGitDialog(null)} title="Clone a repository" titleId="clone-title" locked={busy} wide>
      <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
        <p className="text-narration">The files are copied into this browser, so you can edit, commit and push from this device.</p>
        <div className="field">
          <label htmlFor={urlId}>Repository address</label>
          <input
            id={urlId}
            type="url"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="github.com/owner/repo"
            value={url}
            disabled={busy}
            aria-invalid={!!error || undefined}
            aria-describedby={error ? errId : undefined}
            onChange={(e) => {
              setUrl(e.target.value);
              setError('');
            }}
            autoFocus
          />
          {target && !error && (
            <p className="hint">
              Saved as <span className="num text-ink">{name}</span>
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor={tokenId}>
            Access token <span className="font-normal text-muted">(only for private repositories)</span>
          </label>
          <input
            id={tokenId}
            type="password"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={token}
            disabled={busy}
            onChange={(e) => setToken(e.target.value)}
          />
          <p className="hint">Used for this clone only and never saved. If a private repository needs one, you’ll be asked.</p>
        </div>
        <label className="check">
          <input type="checkbox" checked={full} disabled={busy} onChange={(e) => setFull(e.target.checked)} />
          <span>
            Download the full history
            <span className="hint block">Slower and uses more space. Without it you get the latest version, which is enough to edit, commit and push.</span>
          </span>
        </label>

        {progress && (
          <div role="status" aria-live="polite">
            <div className="mb-2 flex justify-between text-[length:var(--t-sm)]">
              <span>{progress.phase}…</span>
              {progress.pct !== null && <span className="num text-muted">{progress.pct}%</span>}
            </div>
            <div className="progress">
              <span style={{ width: `${progress.pct ?? 8}%` }} />
            </div>
          </div>
        )}
        {error && (
          <p id={errId} role="alert" className="error-text">
            {error}
          </p>
        )}

        <div className="dialog-actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (busy) stop.current = true;
              else st().setGitDialog(null);
            }}
          >
            {busy ? 'Stop' : 'Cancel'}
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !url.trim()}>
            {busy ? 'Cloning…' : 'Clone'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Asked by git when a host wants a token (private clone, push, pull). */
function TokenDialog() {
  const req = useStore((s) => s.tokenRequest);
  const resolve = useStore((s) => s.resolveToken);
  const [token, setToken] = useState('');
  const [remember, setRemember] = useState(false);
  const inputId = useId();
  const help = req ? tokenHelp(req.host) : null;

  useEffect(() => {
    if (req) {
      setToken('');
      setRemember(false);
    }
  }, [req]);

  const finish = (value: string | undefined) => {
    resolve(value, remember);
    setToken('');
  };

  return (
    <Modal open={!!req} onClose={() => finish(undefined)} title={req?.retry ? 'That token didn’t work' : `Sign in to ${req?.host ?? ''}`} titleId="token-title">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (token.trim()) finish(token.trim());
        }}
      >
        <p className="text-narration">
          {req?.retry
            ? 'The host refused it. Check that it hasn’t expired and can read and write this repository.'
            : `${req?.host} needs an access token for this. It’s sent through MoonCode’s relay for this request only.`}
        </p>
        <div className="field">
          <label htmlFor={inputId}>Access token</label>
          <input
            id={inputId}
            type="password"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            autoFocus
          />
          {help && (
            <a className="hint inline-flex items-center gap-1 text-accent!" href={help.url} target="_blank" rel="noreferrer">
              {help.label} <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
        <label className="check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <span>
            Remember until I close this tab
            <span className="hint block">Kept in memory only, never saved to the device.</span>
          </span>
        </label>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={() => finish(undefined)}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={!token.trim()}>
            Continue
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function GitDialogs() {
  return (
    <>
      <WorkspacesDialog />
      <CloneDialog />
      <TokenDialog />
    </>
  );
}
