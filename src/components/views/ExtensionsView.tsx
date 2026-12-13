import { Blocks, Check, Download, ExternalLink, Folder, Palette, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../store';
import {
  formatDownloads,
  searchOpenVsx,
  type MarketplaceCategory,
  type MarketplaceExtension,
} from '../../extensions/openVsx';
import { IconButton } from '../ui/IconButton';

const CATEGORIES: { id: MarketplaceCategory; label: string }[] = [
  { id: 'Themes', label: 'Themes' },
  { id: 'Snippets', label: 'Snippets' },
  { id: 'Programming Languages', label: 'Languages' },
  { id: '', label: 'All' },
];

type ExtTab = 'marketplace' | 'installed';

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

function MarketSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading extensions">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex flex-col gap-2 rounded-[var(--r-md)] bg-nm-concave p-3">
          <div className="flex items-start gap-2">
            <span className="skeleton h-8 w-8 shrink-0" />
            <div className="flex flex-1 flex-col gap-1.5">
              <span className="skeleton h-3.5 w-3/5" />
              <span className="skeleton h-3 w-2/5" />
            </div>
          </div>
          <span className="skeleton h-3 w-4/5" />
          <div className="flex items-center justify-between pt-1">
            <span className="skeleton h-3 w-12" />
            <span className="skeleton h-8 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ExtensionsView() {
  const installed = useStore((s) => s.installedExtensions);
  const installingIds = useStore((s) => s.installingIds);
  const activeEditorThemeId = useStore((s) => s.activeEditorThemeId);
  const activeIconThemeId = useStore((s) => s.activeIconThemeId);
  const installExtension = useStore((s) => s.installExtension);
  const uninstallExtension = useStore((s) => s.uninstallExtension);
  const toggleExtension = useStore((s) => s.toggleExtension);
  const setActiveEditorTheme = useStore((s) => s.setActiveEditorTheme);
  const setActiveIconTheme = useStore((s) => s.setActiveIconTheme);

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
    }, query ? 260 : 0);
    return () => clearTimeout(timer);
  }, [tab, query, category, fetchMarket]);

  useEffect(() => () => abortRef.current?.abort(), []);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pt-1 pb-4">
      <div role="tablist" aria-label="Extensions sections" className="segmented compact w-full">
        <button type="button" role="tab" aria-selected={tab === 'marketplace'} className="flex-1 whitespace-nowrap" onClick={() => setTab('marketplace')}>
          Market
        </button>
        <button type="button" role="tab" aria-selected={tab === 'installed'} className="flex flex-1 items-center justify-center gap-1 whitespace-nowrap" onClick={() => setTab('installed')}>
          Installed
          {installed.length > 0 && <span className="tabular rounded-full bg-accent-soft px-1.5 text-[11px] text-accent">{installed.length}</span>}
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
            <div className="flex items-center justify-between gap-2 rounded-[var(--r-sm)] bg-nm-concave p-3">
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
              <MarketSkeleton />
            ) : results.length === 0 && !error ? (
              <p className="hint py-4">No matching extensions found.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {results.map((ext) => {
                  const isInstalled = installedIds.has(ext.id);
                  const isBusy = !!installingIds[ext.id];
                  return (
                    <li
                      key={ext.id}
                      className="flex flex-col gap-2 rounded-[var(--r-md)] bg-nm-concave p-3"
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
                            <span className="tabular inline-flex shrink-0 items-center gap-1">
                              <Download className="h-3 w-3" /> {formatDownloads(ext.downloadCount)}
                            </span>
                          </p>
                        </div>
                      </div>
                      {ext.description && (
                        <p className="line-clamp-2 text-[length:var(--t-xs)] leading-snug text-narration">{ext.description}</p>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="tabular text-[length:var(--t-xs)] text-muted">v{ext.version}</span>
                        {isInstalled ? (
                          <button type="button" className="btn btn-sm" onClick={() => setTab('installed')}>
                            <Check className="h-4 w-4 text-ok" /> Installed
                          </button>
                        ) : ext.isDesktopOnly ? (
                          <span
                            className="text-[length:var(--t-xs)] text-muted"
                            title={`Ships a native desktop binary (${ext.targetPlatform ?? 'OS-specific'}) that cannot run in a web browser`}
                          >
                            Desktop only
                          </span>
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
          {(activeEditorThemeId || activeIconThemeId) && (
            <div className="flex flex-col gap-2 rounded-[var(--r-md)] bg-nm-concave p-3">
              {activeEditorThemeId && (
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 text-[length:var(--t-xs)] text-narration">
                    <Palette className="h-4 w-4 shrink-0 text-accent" />
                    <span className="truncate">Custom colour theme</span>
                  </span>
                  <button type="button" className="btn btn-sm shrink-0" onClick={() => setActiveEditorTheme(null)}>
                    Default
                  </button>
                </div>
              )}
              {activeIconThemeId && (
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 text-[length:var(--t-xs)] text-narration">
                    <Folder className="h-4 w-4 shrink-0 text-accent" />
                    <span className="truncate">Custom icon theme</span>
                  </span>
                  <button type="button" className="btn btn-sm shrink-0" onClick={() => setActiveIconTheme(null)}>
                    Default
                  </button>
                </div>
              )}
            </div>
          )}

          {installed.length === 0 ? (
            <div className="flex flex-col items-start gap-3 py-4">
              <p className="hint">No extensions installed yet.</p>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => setTab('marketplace')}>
                Browse Marketplace
              </button>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {installed.map((ext) => {
                const snippetCount = ext.snippets.reduce((n, s) => n + s.items.length, 0);
                const iconThemes = ext.iconThemes ?? [];
                const summaryParts: string[] = [];
                if (ext.themes.length) summaryParts.push(`${ext.themes.length} theme${ext.themes.length === 1 ? '' : 's'}`);
                if (iconThemes.length) summaryParts.push(`${iconThemes.length} icon pack${iconThemes.length === 1 ? '' : 's'}`);
                if (snippetCount) summaryParts.push(`${snippetCount} snippet${snippetCount === 1 ? '' : 's'}`);
                if (ext.languages.length) summaryParts.push(`${ext.languages.length} language${ext.languages.length === 1 ? '' : 's'}`);

                return (
                  <li
                    key={ext.id}
                    className={`flex flex-col gap-2 rounded-[var(--r-md)] bg-nm-concave p-3 ${ext.enabled ? '' : 'opacity-65'}`}
                  >
                    <div className="flex items-start gap-2">
                      <ExtIcon url={ext.iconUrl} name={ext.displayName} />
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-[length:var(--t-ui)] font-semibold text-ink">{ext.displayName}</span>
                        <span className="tabular block truncate text-[length:var(--t-xs)] text-muted">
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

                    {summaryParts.length > 0 && (
                      <p className="text-[length:var(--t-xs)] text-muted">{summaryParts.join(' · ')}</p>
                    )}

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
                              className={`flex min-h-8 w-full items-center gap-2 rounded-[var(--r-xs)] px-2 py-1 text-left text-[length:var(--t-xs)] ${
                                active
                                  ? 'bg-accent-soft text-ink'
                                  : 'bg-surface text-narration hover:bg-fill'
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

                    {ext.enabled && iconThemes.length > 0 && (
                      <div className="flex flex-col gap-1 pt-1">
                        {iconThemes.map((it) => {
                          const active = activeIconThemeId === it.id;
                          return (
                            <button
                              key={it.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setActiveIconTheme(active ? null : it.id)}
                              className={`flex min-h-8 w-full items-center gap-2 rounded-[var(--r-xs)] px-2 py-1 text-left text-[length:var(--t-xs)] ${
                                active
                                  ? 'bg-accent-soft text-ink'
                                  : 'bg-surface text-narration hover:bg-fill'
                              }`}
                            >
                              <Folder className="h-3.5 w-3.5 shrink-0 text-accent" />
                              <span className="min-w-0 flex-1 truncate">{it.label}</span>
                              {active && <Check className="h-4 w-4 shrink-0 text-accent" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
