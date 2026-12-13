import { Blocks, Check, Download, ExternalLink, Palette, RefreshCw, Search, Settings2, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../store';
import type { FlairSettings } from '../../store/flairSlice';
import {
  formatDownloads,
  searchOpenVsx,
  type MarketplaceCategory,
  type MarketplaceExtension,
} from '../../extensions/openVsx';
import { IconButton } from '../ui/IconButton';
import { Toggle } from '../ui/Toggle';

const TOGGLES: { key: keyof FlairSettings; name: string; description: string }[] = [
  { key: 'bracketColors', name: 'Bracket pair colours', description: 'Colour matching brackets by how deeply they nest.' },
  { key: 'minimap', name: 'Minimap', description: 'An overview of the file on the right edge of the editor.' },
  { key: 'stickyScroll', name: 'Sticky scroll', description: 'Keep the enclosing block in view while scrolling.' },
  { key: 'wordWrap', name: 'Word wrap', description: 'Wrap long lines at the editor width.' },
  { key: 'formatOnSave', name: 'Format on save', description: 'Run the formatter before each save.' },
];

const LANGS = [
  ['TypeScript and JavaScript', 'Completions, errors, go to definition, rename'],
  ['JSON', 'Validation and formatting'],
  ['CSS, SCSS and Less', 'Completions, colour swatches, validation'],
  ['HTML', 'Tag completion and formatting'],
  ['Markdown, Python, Rust, Go, YAML and more', 'Syntax colours for over 80 languages'],
];

const CATEGORIES: { id: MarketplaceCategory; label: string }[] = [
  { id: 'Themes', label: 'Themes' },
  { id: 'Snippets', label: 'Snippets' },
  { id: 'Programming Languages', label: 'Languages' },
  { id: '', label: 'All' },
];

type ExtTab = 'marketplace' | 'installed' | 'builtin';

function ExtIcon({ url, name }: { url: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  if (!url || broken) {
    return (
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[var(--r-xs)] bg-fill text-accent">
        <Blocks className="h-4 w-4" strokeWidth={1.75} />
      </span>
    );
  }
  return (
    <img
      src={url}
      alt={`${name} icon`}
      loading="lazy"
      onError={() => setBroken(true)}
      className="h-8 w-8 shrink-0 rounded-[var(--r-xs)] bg-fill object-contain p-1"
    />
  );
}

export function ExtensionsView() {
  const flair = useStore((s) => s.flair);
  const setFlair = useStore((s) => s.setFlair);
  const showView = useStore((s) => s.showView);
  const installed = useStore((s) => s.installedExtensions);
  const installingIds = useStore((s) => s.installingIds);
  const activeEditorThemeId = useStore((s) => s.activeEditorThemeId);
  const installExtension = useStore((s) => s.installExtension);
  const uninstallExtension = useStore((s) => s.uninstallExtension);
  const toggleExtension = useStore((s) => s.toggleExtension);
  const setActiveEditorTheme = useStore((s) => s.setActiveEditorTheme);

  const [tab, setTab] = useState<ExtTab>('marketplace');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<MarketplaceCategory>('Themes');
  const [results, setResults] = useState<MarketplaceExtension[]>([]);
  const [totalSize, setTotalSize] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const installedIds = useMemo(() => new Set(installed.map((x) => x.id)), [installed]);

  const fetchMarket = useCallback(
    async (opts: { q: string; cat: MarketplaceCategory; offset?: number; append?: boolean }) => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      setLoading(true);
      setError('');
      try {
        const res = await searchOpenVsx(
          {
            query: opts.q,
            category: opts.q.trim() ? '' : opts.cat,
            size: 20,
            offset: opts.offset ?? 0,
          },
          ac.signal,
        );
        setTotalSize(res.totalSize);
        setResults((prev) => (opts.append ? [...prev, ...res.extensions] : res.extensions));
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load Open VSX Marketplace.');
      } finally {
        if (abortRef.current === ac) setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (tab !== 'marketplace') return;
    const timer = setTimeout(() => {
      void fetchMarket({ q: query, cat: category, offset: 0, append: false });
    }, query ? 280 : 0);
    return () => clearTimeout(timer);
  }, [tab, query, category, fetchMarket]);

  useEffect(() => () => abortRef.current?.abort(), []);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pt-1 pb-4">
      <div role="tablist" aria-label="Extensions sections" className="segmented compact w-full">
        <button type="button" role="tab" aria-selected={tab === 'marketplace'} className="flex-1 px-2! whitespace-nowrap" onClick={() => setTab('marketplace')}>
          Market
        </button>
        <button type="button" role="tab" aria-selected={tab === 'installed'} className="flex flex-1 items-center justify-center gap-1 px-2! whitespace-nowrap" onClick={() => setTab('installed')}>
          Installed
          {installed.length > 0 && <span className="num rounded-full bg-accent-soft px-1 text-[11px] text-accent">{installed.length}</span>}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'builtin'} className="flex-1 px-2! whitespace-nowrap" onClick={() => setTab('builtin')}>
          Built-in
        </button>
      </div>

      {tab === 'marketplace' && (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Open VSX…"
              aria-label="Search Open VSX Marketplace"
              className="pl-10!"
            />
          </div>

          {!query.trim() && (
            <div className="flex flex-wrap gap-1">
              {CATEGORIES.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  className="chip"
                  aria-pressed={category === c.id}
                  onClick={() => setCategory(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div className="flex items-center justify-between gap-2 rounded-[var(--r-sm)] border border-line bg-nm-concave p-3">
              <p role="alert" className="error-text">
                {error}
              </p>
              <IconButton label="Retry" onClick={() => void fetchMarket({ q: query, cat: category })}>
                <RefreshCw className="h-4 w-4" />
              </IconButton>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-auto pr-1">
            {loading && results.length === 0 ? (
              <p className="hint py-4">Loading from Open VSX…</p>
            ) : results.length === 0 && !error ? (
              <p className="hint py-4">No matching extensions found on Open VSX.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {results.map((ext) => {
                  const isInstalled = installedIds.has(ext.id);
                  const isBusy = !!installingIds[ext.id];
                  return (
                    <li
                      key={ext.id}
                      className="flex flex-col gap-2 rounded-[var(--r-md)] border border-line bg-nm-concave p-3"
                    >
                      <div className="flex items-start gap-2">
                        <ExtIcon url={ext.iconUrl} name={ext.displayName} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <span className="truncate text-[length:var(--t-ui)] font-semibold text-ink">{ext.displayName}</span>
                            <a
                              href={ext.url}
                              target="_blank"
                              rel="noreferrer"
                              title="View on Open VSX"
                              aria-label={`View ${ext.displayName} on Open VSX`}
                              className="shrink-0 text-muted hover:text-accent"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>
                          <p className="flex items-center gap-2 text-[length:var(--t-xs)] text-muted">
                            <span className="truncate">{ext.namespace}</span>
                            <span className="num inline-flex shrink-0 items-center gap-1">
                              <Download className="h-3 w-3" /> {formatDownloads(ext.downloadCount)}
                            </span>
                          </p>
                        </div>
                      </div>
                      {ext.description && (
                        <p className="line-clamp-2 text-[length:var(--t-xs)] leading-snug text-narration">{ext.description}</p>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="num text-[length:var(--t-xs)] text-muted">v{ext.version}</span>
                        {isInstalled ? (
                          <button type="button" className="btn btn-sm" onClick={() => setTab('installed')}>
                            <Check className="h-4 w-4 text-ok" /> Installed
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            disabled={isBusy}
                            onClick={() => void installExtension(ext)}
                          >
                            {isBusy ? 'Installing…' : 'Install'}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {results.length > 0 && results.length < totalSize && (
              <button
                type="button"
                className="btn btn-sm mt-3 w-full"
                disabled={loading}
                onClick={() => void fetchMarket({ q: query, cat: category, offset: results.length, append: true })}
              >
                {loading ? 'Loading…' : 'Load more'}
              </button>
            )}
          </div>
        </div>
      )}

      {tab === 'installed' && (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto pr-1">
          {activeEditorThemeId && (
            <div className="flex items-center justify-between gap-2 rounded-[var(--r-md)] border border-line bg-nm-concave p-3">
              <span className="flex min-w-0 items-center gap-2 text-[length:var(--t-xs)] text-narration">
                <Palette className="h-4 w-4 shrink-0 text-accent" />
                <span className="truncate">Custom editor theme active</span>
              </span>
              <button type="button" className="btn btn-sm shrink-0" onClick={() => setActiveEditorTheme(null)}>
                Default
              </button>
            </div>
          )}

          {installed.length === 0 ? (
            <div className="flex flex-col items-start gap-3 py-4">
              <p className="hint">No extensions installed yet. Browse Open VSX to install color themes, code snippets, and language definitions.</p>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => setTab('marketplace')}>
                Browse Marketplace
              </button>
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {installed.map((ext) => {
                const snippetCount = ext.snippets.reduce((n, s) => n + s.items.length, 0);
                return (
                  <li
                    key={ext.id}
                    className={`flex flex-col gap-2 rounded-[var(--r-md)] border border-line bg-nm-concave p-3 ${ext.enabled ? '' : 'opacity-65'}`}
                  >
                    <div className="flex items-start gap-2">
                      <ExtIcon url={ext.iconUrl} name={ext.displayName} />
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-[length:var(--t-ui)] font-semibold text-ink">{ext.displayName}</span>
                        <span className="num block truncate text-[length:var(--t-xs)] text-muted">
                          {ext.namespace} · v{ext.version}
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={ext.enabled}
                        aria-label={`Enable ${ext.displayName}`}
                        className="switch mt-1"
                        onClick={() => void toggleExtension(ext.id, !ext.enabled)}
                      />
                      <IconButton label={`Remove ${ext.displayName}`} onClick={() => void uninstallExtension(ext.id)}>
                        <Trash2 className="h-4 w-4 text-danger" />
                      </IconButton>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {ext.themes.length > 0 && (
                        <span className="spark-pill num text-[length:var(--t-xs)]!">
                          {ext.themes.length} theme{ext.themes.length === 1 ? '' : 's'}
                        </span>
                      )}
                      {snippetCount > 0 && (
                        <span className="spark-pill num text-[length:var(--t-xs)]!">
                          {snippetCount} snippet{snippetCount === 1 ? '' : 's'}
                        </span>
                      )}
                      {ext.languages.length > 0 && (
                        <span className="spark-pill num text-[length:var(--t-xs)]!">
                          {ext.languages.length} language{ext.languages.length === 1 ? '' : 's'}
                        </span>
                      )}
                    </div>

                    {ext.enabled && ext.themes.length > 0 && (
                      <div className="flex flex-col gap-1 pt-1">
                        {ext.themes.map((t) => {
                          const active = activeEditorThemeId === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setActiveEditorTheme(active ? null : t.id)}
                              className={`flex min-h-8 w-full items-center gap-2 rounded-[var(--r-xs)] border px-2 py-1 text-left text-[length:var(--t-xs)] ${
                                active
                                  ? 'border-accent bg-accent-soft text-ink'
                                  : 'border-line bg-surface text-narration hover:bg-fill'
                              }`}
                            >
                              <span className="flex shrink-0 items-center gap-1" aria-hidden>
                                <span className="h-3 w-3 rounded-[2px] border border-line-strong" style={{ background: t.theme.swatches.bg }} />
                                <span className="h-3 w-3 rounded-[2px] border border-line-strong" style={{ background: t.theme.swatches.accent }} />
                              </span>
                              <span className="min-w-0 flex-1 truncate">{t.label}</span>
                              {active && <Check className="h-4 w-4 shrink-0 text-accent" />}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {ext.hasCodeEntry && (
                      <p className="hint text-[length:var(--t-xs)]! leading-snug">
                        Declarative themes, snippets &amp; languages run in MoonCode; JS runtime scripts require the desktop VS Code host.
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {tab === 'builtin' && (
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-auto pb-4">
          <button type="button" onClick={() => showView('appearance')} className="btn btn-ghost w-full justify-start!">
            <Settings2 className="h-4 w-4 text-accent" strokeWidth={1.75} />
            Appearance settings
          </button>

          <section>
            <h3 className="section-label mb-2 font-[family-name:var(--font)]!">Editor features</h3>
            <div>
              {TOGGLES.map((t) => (
                <Toggle key={t.key} label={t.name} description={t.description} checked={!!flair[t.key]} onChange={(v) => setFlair({ [t.key]: v })} />
              ))}
            </div>
          </section>

          <section>
            <h3 className="section-label mb-2 font-[family-name:var(--font)]!">Built-in languages</h3>
            <ul className="list">
              {LANGS.map(([name, desc]) => (
                <li key={name} className="min-h-0! items-start!">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[length:var(--t-ui)] text-ink">{name}</span>
                    <span className="meta">{desc}</span>
                  </span>
                  <span className="chip h-8! px-3! text-ok!">On</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
