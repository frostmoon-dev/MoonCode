import { ExternalLink, FolderGit2, FolderOpen, GitBranchPlus, KeyRound, Lock, RefreshCw, Search, Sparkles, Trash2, User } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useStore } from '../../store';
import { loadGit } from '../../store/gitSlice';
import { Modal } from '../ui/Modal';
import { IconButton } from '../ui/IconButton';
import { explainGitError, parseRepoUrl, tokenHelp, uniqueName } from '../../git/url';
import {
  fetchGitHubAccount,
  fetchPublicGitHubRepos,
  filterGitHubRepos,
  suggestAuthorEmail,
  type GitHubRepo,
  type GitHubUser,
  type RepoVisibilityFilter,
} from '../../git/github';
import { supportsFsAccess } from '../../fs/fsAccessProvider';

const GH_USER_KEY = 'mooncode:gh-username';
const GH_TOKEN_KEY = 'mooncode:gh-token';

/** In-memory GitHub token for the current tab when the user did not opt into device storage. */
let sessionGitHubToken = '';

function readStored(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function writeStored(key: string, value: string) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    /* ignore blocked storage */
  }
}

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

/** Browse your GitHub repositories or paste any repository URL to clone. */
function CloneDialog() {
  const open = useStore((s) => s.gitDialog === 'clone');
  const repos = useStore((s) => s.repos);
  const st = useStore.getState;

  const urlId = useId();
  const tokenId = useId();
  const errId = useId();
  const ghUserId = useId();
  const ghTokenId = useId();

  // Shared clone state
  const [sourceTab, setSourceTab] = useState<'github' | 'url'>('github');
  const [full, setFull] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cloningRepo, setCloningRepo] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ phase: string; pct: number | null } | null>(null);
  const stop = useRef(false);

  // Manual URL tab state
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');

  // GitHub picker tab state
  const [ghAuthMode, setGhAuthMode] = useState<'username' | 'token'>(() => (sessionGitHubToken || readStored(GH_TOKEN_KEY) ? 'token' : 'username'));
  const [ghUsername, setGhUsername] = useState(() => readStored(GH_USER_KEY));
  const [ghTokenInput, setGhTokenInput] = useState('');
  const [rememberDevice, setRememberDevice] = useState(() => !!readStored(GH_TOKEN_KEY));
  const [ghAccount, setGhAccount] = useState<{ user: GitHubUser; repos: GitHubRepo[]; token?: string } | null>(null);
  const [ghLoading, setGhLoading] = useState(false);
  const [ghError, setGhError] = useState('');
  const [ghFilter, setGhFilter] = useState('');
  const [ghVisibility, setGhVisibility] = useState<RepoVisibilityFilter>('all');
  const abortRef = useRef<AbortController | null>(null);

  const loadGitHub = useCallback(async (opts: { token?: string; username?: string; persistToken?: boolean }) => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setGhLoading(true);
    setGhError('');
    try {
      if (opts.token) {
        const clean = opts.token.trim();
        const data = await fetchGitHubAccount(clean, ac.signal);
        sessionGitHubToken = clean;
        if (opts.persistToken) writeStored(GH_TOKEN_KEY, clean);
        writeStored(GH_USER_KEY, data.user.login);
        setGhUsername(data.user.login);
        setGhAccount({ ...data, token: clean });
        void loadGit().then((g) => g.rememberToken('github.com', clean));
      } else if (opts.username) {
        const data = await fetchPublicGitHubRepos(opts.username, ac.signal);
        writeStored(GH_USER_KEY, data.user.login);
        setGhUsername(data.user.login);
        setGhAccount({ ...data });
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setGhError(err instanceof Error ? err.message : 'Could not load GitHub repositories.');
    } finally {
      if (abortRef.current === ac) setGhLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      return;
    }
    setUrl('');
    setToken('');
    setFull(false);
    setError('');
    setGhError('');
    setProgress(null);
    setCloningRepo(null);
    setGhFilter('');
    setGhVisibility('all');

    // Auto-load saved GitHub session or username when opening.
    const savedToken = sessionGitHubToken || readStored(GH_TOKEN_KEY);
    const savedUser = readStored(GH_USER_KEY);
    if (savedToken && !ghAccount?.token) {
      void loadGitHub({ token: savedToken, persistToken: !!readStored(GH_TOKEN_KEY) });
    } else if (savedUser && !ghAccount) {
      void loadGitHub({ username: savedUser });
    }
  }, [open, ghAccount, loadGitHub]);

  const parsed = useMemo(() => (url.trim() ? parseRepoUrl(url) : null), [url]);
  const target = parsed && 'url' in parsed ? parsed : null;
  const name = target ? uniqueName(target.name, repos.map((r) => r.name)) : '';

  const filteredGitHubRepos = useMemo(
    () => (ghAccount ? filterGitHubRepos(ghAccount.repos, ghFilter, ghAccount.token ? ghVisibility : 'all') : []),
    [ghAccount, ghFilter, ghVisibility],
  );

  const clonedByUrl = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of repos) m.set(r.url.toLowerCase(), r.name);
    return m;
  }, [repos]);

  const runClone = async (params: { url: string; host: string; targetName: string; authToken?: string; label: string }) => {
    if (busy) return;
    setError('');
    setGhError('');
    setBusy(true);
    setCloningRepo(params.label);
    stop.current = false;
    setProgress({ phase: 'Connecting', pct: null });
    try {
      await st().cloneRepo({
        url: params.url,
        host: params.host,
        name: params.targetName,
        token: params.authToken || undefined,
        fullHistory: full,
        shouldStop: () => stop.current,
        onProgress: (ev) =>
          setProgress({ phase: PHASES[ev.phase] ?? ev.phase, pct: ev.total ? Math.min(100, Math.round((ev.loaded / ev.total) * 100)) : null }),
      });
      // Seed git commit author from GitHub profile if not set yet.
      if (ghAccount?.user && !st().author) {
        st().setAuthor({
          name: ghAccount.user.name || ghAccount.user.login,
          email: suggestAuthorEmail(ghAccount.user),
        });
      }
      setToken('');
      st().setGitDialog(null);
    } catch (err) {
      const msg = explainGitError(err);
      if (sourceTab === 'github') setGhError(msg);
      else setError(msg);
      setProgress(null);
    } finally {
      setBusy(false);
      setCloningRepo(null);
    }
  };

  const submitUrl = async (e: FormEvent) => {
    e.preventDefault();
    const p = parseRepoUrl(url);
    if ('error' in p) {
      setError(p.error);
      return;
    }
    await runClone({
      url: p.url,
      host: p.host,
      targetName: name,
      authToken: token.trim() || undefined,
      label: p.name,
    });
  };

  const submitGitHubConnect = (e: FormEvent) => {
    e.preventDefault();
    if (ghAuthMode === 'token') {
      void loadGitHub({ token: ghTokenInput, persistToken: rememberDevice });
    } else {
      void loadGitHub({ username: ghUsername });
    }
  };

  const disconnectGitHub = () => {
    abortRef.current?.abort();
    sessionGitHubToken = '';
    writeStored(GH_TOKEN_KEY, '');
    writeStored(GH_USER_KEY, '');
    setGhAccount(null);
    setGhTokenInput('');
    setGhUsername('');
    setGhError('');
    setGhFilter('');
    setRememberDevice(false);
  };

  const cloneFromGitHub = (r: GitHubRepo) => {
    const folderName = uniqueName(r.name, repos.map((x) => x.name));
    void runClone({
      url: r.url,
      host: 'github.com',
      targetName: folderName,
      authToken: ghAccount?.token,
      label: r.fullName,
    });
  };

  const ghHelp = tokenHelp('github.com');

  return (
    <Modal open={open} onClose={() => st().setGitDialog(null)} title="Clone a repository" titleId="clone-title" locked={busy} wide>
      <div className="flex flex-col gap-4">
        <div role="tablist" aria-label="Repository source" className="segmented compact self-start">
          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === 'github'}
            disabled={busy}
            onClick={() => setSourceTab('github')}
          >
            From GitHub
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === 'url'}
            disabled={busy}
            onClick={() => setSourceTab('url')}
          >
            By URL
          </button>
        </div>

        {sourceTab === 'github' ? (
          <div className="flex flex-col gap-4">
            {!ghAccount ? (
              <form onSubmit={submitGitHubConnect} className="flex flex-col gap-4" noValidate>
                <p className="text-narration">
                  Choose a repository directly from your GitHub account instead of typing the URL.
                </p>

                <div role="radiogroup" aria-label="GitHub connection method" className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={ghAuthMode === 'username'}
                    className="chip gap-2"
                    aria-pressed={ghAuthMode === 'username'}
                    onClick={() => {
                      setGhAuthMode('username');
                      setGhError('');
                    }}
                  >
                    <User className="h-4 w-4" /> Public username
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={ghAuthMode === 'token'}
                    className="chip gap-2"
                    aria-pressed={ghAuthMode === 'token'}
                    onClick={() => {
                      setGhAuthMode('token');
                      setGhError('');
                    }}
                  >
                    <KeyRound className="h-4 w-4" /> Personal token (private & public)
                  </button>
                </div>

                {ghAuthMode === 'username' ? (
                  <div className="field">
                    <label htmlFor={ghUserId}>GitHub username</label>
                    <input
                      id={ghUserId}
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder="frostmoon-dev"
                      value={ghUsername}
                      disabled={ghLoading}
                      onChange={(e) => {
                        setGhUsername(e.target.value);
                        setGhError('');
                      }}
                      autoFocus
                    />
                    <p className="hint">Lists public repositories for this account without needing a token.</p>
                  </div>
                ) : (
                  <>
                    <div className="field">
                      <label htmlFor={ghTokenId}>GitHub personal access token</label>
                      <input
                        id={ghTokenId}
                        type="password"
                        autoComplete="off"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder="github_pat_…"
                        value={ghTokenInput}
                        disabled={ghLoading}
                        onChange={(e) => {
                          setGhTokenInput(e.target.value);
                          setGhError('');
                        }}
                        autoFocus
                      />
                      {ghHelp && (
                        <a className="hint inline-flex items-center gap-1 text-accent!" href={ghHelp.url} target="_blank" rel="noreferrer">
                          {ghHelp.label} (grant Contents read/write) <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={rememberDevice}
                        disabled={ghLoading}
                        onChange={(e) => setRememberDevice(e.target.checked)}
                      />
                      <span>
                        Keep connected on this device
                        <span className="hint block">Saves your token in this browser so your repositories load automatically next time.</span>
                      </span>
                    </label>
                  </>
                )}

                {ghError && (
                  <p role="alert" className="error-text">
                    {ghError}
                  </p>
                )}

                <div className="dialog-actions">
                  <button type="button" className="btn" onClick={() => st().setGitDialog(null)}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={ghLoading || (ghAuthMode === 'token' ? !ghTokenInput.trim() : !ghUsername.trim())}
                  >
                    {ghLoading ? 'Loading…' : 'Load repositories'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 rounded-[var(--r-md)] bg-nm-concave px-3 py-2">
                  {ghAccount.user.avatarUrl ? (
                    <img src={ghAccount.user.avatarUrl} alt="" className="h-6 w-6 shrink-0 rounded-full" />
                  ) : (
                    <User className="h-4 w-4 shrink-0 text-accent" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-[length:var(--t-ui)]">
                    <span className="font-semibold text-ink">@{ghAccount.user.login}</span>
                    <span className="tabular ml-2 text-[length:var(--t-xs)] text-muted">
                      {ghAccount.repos.length} {ghAccount.repos.length === 1 ? 'repo' : 'repos'}
                      {ghAccount.token ? ' · public & private' : ' · public'}
                    </span>
                  </span>
                  <IconButton
                    label="Refresh repositories"
                    disabled={ghLoading || busy}
                    onClick={() =>
                      void loadGitHub(
                        ghAccount.token
                          ? { token: ghAccount.token, persistToken: !!readStored(GH_TOKEN_KEY) }
                          : { username: ghAccount.user.login },
                      )
                    }
                  >
                    <RefreshCw className={`h-4 w-4 ${ghLoading ? 'animate-spin' : ''}`} />
                  </IconButton>
                  <button type="button" className="btn btn-sm" disabled={busy} onClick={disconnectGitHub}>
                    Switch account
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      type="search"
                      value={ghFilter}
                      onChange={(e) => setGhFilter(e.target.value)}
                      placeholder="Filter repositories…"
                      aria-label="Filter GitHub repositories"
                      disabled={busy}
                      className="pl-10!"
                      autoFocus
                    />
                  </div>
                  {ghAccount.token && (
                    <div role="radiogroup" aria-label="Filter visibility" className="segmented compact">
                      {(['all', 'public', 'private'] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          role="radio"
                          aria-checked={ghVisibility === v}
                          disabled={busy}
                          onClick={() => setGhVisibility(v)}
                          className="capitalize"
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="max-h-[280px] overflow-auto rounded-[var(--r-md)] bg-nm-concave p-1">
                  {ghLoading && filteredGitHubRepos.length === 0 ? (
                    <div className="flex flex-col gap-2 p-2" aria-busy="true" aria-label="Loading repositories">
                      {[0, 1, 2, 3].map((i) => (
                        <div key={i} className="flex items-center gap-3 px-2 py-2">
                          <span className="skeleton h-4 w-4 shrink-0" />
                          <div className="flex flex-1 flex-col gap-1">
                            <span className="skeleton h-3.5 w-2/5" />
                            <span className="skeleton h-3 w-3/5" />
                          </div>
                          <span className="skeleton h-8 w-16 shrink-0" />
                        </div>
                      ))}
                    </div>
                  ) : filteredGitHubRepos.length === 0 ? (
                    <p className="hint px-3 py-6 text-center">
                      {ghAccount.repos.length === 0 ? 'No repositories found for this account.' : 'No repositories match that filter.'}
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {filteredGitHubRepos.map((r) => {
                        const existingName = clonedByUrl.get(r.url.toLowerCase());
                        const isCloningThis = cloningRepo === r.fullName;
                        return (
                          <li
                            key={r.id}
                            className="flex items-center gap-3 rounded-[var(--r-xs)] px-3 py-2 hover:bg-fill"
                          >
                            {r.private ? (
                              <Lock className="h-4 w-4 shrink-0 text-spark" strokeWidth={1.75} aria-label="Private" />
                            ) : (
                              <FolderGit2 className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} aria-label="Public" />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="truncate font-semibold text-ink">{r.fullName}</span>
                                {r.private && <span className="spark-pill py-0! text-[length:var(--t-xs)]!">Private</span>}
                              </div>
                              <p className="truncate text-[length:var(--t-xs)] text-muted">
                                {r.language && <span>{r.language} · </span>}
                                <span>updated {ago(r.updatedAt)}</span>
                                {r.description && <span> · {r.description}</span>}
                              </p>
                            </div>
                            {existingName ? (
                              <button
                                type="button"
                                className="btn btn-sm shrink-0"
                                disabled={busy}
                                onClick={() => {
                                  st().setGitDialog(null);
                                  void st().openRepo(existingName);
                                }}
                              >
                                Open
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-sm btn-primary shrink-0"
                                disabled={busy}
                                onClick={() => cloneFromGitHub(r)}
                              >
                                {isCloningThis ? 'Cloning…' : 'Clone'}
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <label className="check">
                  <input type="checkbox" checked={full} disabled={busy} onChange={(e) => setFull(e.target.checked)} />
                  <span>
                    Download the full history
                    <span className="hint block">Slower and uses more space. Without it you get the latest version.</span>
                  </span>
                </label>

                {progress && (
                  <div role="status" aria-live="polite">
                    <div className="mb-2 flex justify-between text-[length:var(--t-sm)]">
                      <span>
                        {cloningRepo ? `${cloningRepo}: ` : ''}
                        {progress.phase}…
                      </span>
                      {progress.pct !== null && <span className="num text-muted">{progress.pct}%</span>}
                    </div>
                    <div className="progress">
                      <span style={{ width: `${progress.pct ?? 8}%` }} />
                    </div>
                  </div>
                )}
                {ghError && (
                  <p role="alert" className="error-text">
                    {ghError}
                  </p>
                )}

                <div className="dialog-actions mt-0!">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      if (busy) stop.current = true;
                      else st().setGitDialog(null);
                    }}
                  >
                    {busy ? 'Stop' : 'Close'}
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <form onSubmit={(e) => void submitUrl(e)} noValidate className="flex flex-col gap-4">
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
        )}
      </div>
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
