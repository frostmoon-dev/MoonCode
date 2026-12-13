import { CaseSensitive, ChevronRight, Regex, Replace, ReplaceAll, WholeWord } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useStore } from '../../store';
import { FileIcon } from '../../lib/fileIcon';
import { basename, dirname, extname } from '../../lib/path';
import { IconButton } from '../ui/IconButton';

const TEXT_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.md', '.css', '.scss', '.less', '.html', '.txt', '.yml', '.yaml', '.toml', '.py', '.rs', '.go', '.sh', '.svg', '.xml', '.vue', '.svelte', '']);
const MAX_RESULTS = 2000;

interface Hit {
  line: number;
  col: number;
  text: string;
  start: number;
  end: number;
}

function buildRegex(query: string, matchCase: boolean, wholeWord: boolean, regex: boolean): RegExp | string {
  if (!query) return '';
  try {
    let src = regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (wholeWord) src = `\\b${src}\\b`;
    return new RegExp(src, matchCase ? 'g' : 'gi');
  } catch (e) {
    return e instanceof Error ? e.message : 'Invalid regular expression';
  }
}

export function SearchView() {
  const entries = useStore((s) => s.entries);
  const workspace = useStore((s) => s.workspace);
  const [query, setQuery] = useState('');
  const [replace, setReplace] = useState('');
  const [showReplace, setShowReplace] = useState(false);
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [regex, setRegex] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const deferred = useDeferredValue(query);

  // Local folders load lazily; pull in text files so search covers the whole tree.
  useEffect(() => {
    if (workspace?.kind !== 'local' || !deferred) return;
    const st = useStore.getState();
    const pending = Object.values(st.entries)
      .filter((n) => n.kind === 'file' && n.content === undefined && TEXT_EXT.has(extname(n.path)))
      .slice(0, 400);
    pending.forEach((n) => void st.ensureLoaded(n.path));
  }, [deferred, workspace]);

  const re = useMemo(() => buildRegex(deferred, matchCase, wholeWord, regex), [deferred, matchCase, wholeWord, regex]);

  const results = useMemo(() => {
    if (!(re instanceof RegExp)) return [];
    const out: { path: string; hits: Hit[] }[] = [];
    let total = 0;
    const files = Object.values(entries)
      .filter((n) => n.kind === 'file' && n.content !== undefined)
      .sort((a, b) => a.path.localeCompare(b.path));
    for (const n of files) {
      const hits: Hit[] = [];
      n.content!.split('\n').forEach((line, i) => {
        re.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = re.exec(line)) && total < MAX_RESULTS) {
          if (m[0].length === 0) {
            re.lastIndex++;
            continue;
          }
          hits.push({ line: i + 1, col: m.index + 1, text: line, start: m.index, end: m.index + m[0].length });
          total++;
        }
      });
      if (hits.length) out.push({ path: n.path, hits });
    }
    return out;
  }, [entries, re]);

  const total = results.reduce((a, r) => a + r.hits.length, 0);

  const replaceIn = (path: string) => {
    if (!(re instanceof RegExp)) return;
    const st = useStore.getState();
    const content = st.entries[path]?.content;
    if (content === undefined) return;
    st.setContent(path, content.replace(new RegExp(re.source, re.flags), replace));
  };
  const replaceAll = () => {
    results.forEach((r) => replaceIn(r.path));
    useStore.getState().toast('success', `Replaced ${total} occurrence${total === 1 ? '' : 's'} in ${results.length} file${results.length === 1 ? '' : 's'}`, 'Files are modified but not saved.');
  };

  const toggleBtn = (on: boolean, set: (v: boolean) => void, label: string, Icon: typeof Regex) => (
    <IconButton label={label} active={on} onClick={() => set(!on)} className={on ? 'text-accent!' : ''}>
      <Icon className="h-4 w-4" />
    </IconButton>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex gap-1 px-3 pb-3">
        <IconButton label={showReplace ? 'Hide replace' : 'Show replace'} aria-expanded={showReplace} onClick={() => setShowReplace(!showReplace)} className="mt-1.5">
          <ChevronRight className={`h-4 w-4 ${showReplace ? 'rotate-90' : ''}`} />
        </IconButton>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="relative">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              aria-label="Search"
              className="pr-[100px]! pl-4!"
            />
            <span className="absolute top-1/2 right-2 flex -translate-y-1/2 gap-0.5">
              {toggleBtn(matchCase, setMatchCase, 'Match case', CaseSensitive)}
              {toggleBtn(wholeWord, setWholeWord, 'Match whole word', WholeWord)}
              {toggleBtn(regex, setRegex, 'Use regular expression', Regex)}
            </span>
          </div>
          {showReplace && (
                <div className="relative">
                  <Replace className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    value={replace}
                    onChange={(e) => setReplace(e.target.value)}
                    placeholder="Replace"
                    aria-label="Replace"
                    className="pr-11! pl-10!"
                  />
                  <IconButton label="Replace all" disabled={!total} onClick={replaceAll} className="absolute! top-1/2 right-2 -translate-y-1/2">
                    <ReplaceAll className="h-4 w-4" />
                  </IconButton>
                </div>
          )}
        </div>
      </div>

      {typeof re === 'string' && re && <p role="alert" className="error-text mx-5 mb-2">{re}</p>}
      {deferred && re instanceof RegExp && (
        <p className="hint px-5 pb-2">
          {total === 0 ? 'No results found.' : `${total}${total >= MAX_RESULTS ? '+' : ''} results in ${results.length} file${results.length === 1 ? '' : 's'}`}
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-auto pb-4">
        {results.map(({ path, hits }) => (
          <div key={path}>
            <button
              className="row group w-[calc(100%-16px)]! text-left"
              onClick={() => setCollapsed((c) => ({ ...c, [path]: !c[path] }))}
            >
              <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-muted ${collapsed[path] ? '' : 'rotate-90'}`} />
              <FileIcon path={path} />
              <span className="ml-1 truncate text-ink">{basename(path)}</span>
              <span className="truncate text-[length:var(--t-xs)] text-muted">{dirname(path)}</span>
              <span className="flex-1" />
              <span className="num rounded-full bg-fill px-1.5 text-[11px] text-muted">{hits.length}</span>
              {showReplace && (
                <span
                  role="button"
                  title="Replace in file"
                  className="icon-btn hidden! h-6! w-6! group-hover:grid! group-focus-within:grid!"
                  onClick={(e) => {
                    e.stopPropagation();
                    replaceIn(path);
                  }}
                >
                  <ReplaceAll className="h-3.5 w-3.5" />
                </span>
              )}
            </button>
            {!collapsed[path] &&
              hits.map((h, i) => {
                const lead = Math.max(0, h.start - 24);
                return (
                  <button
                    key={i}
                    className="row w-[calc(100%-16px)]! truncate pl-10! text-left font-mono text-[length:var(--t-sm)]!"
                    onClick={() => void useStore.getState().openAt(path, h.line, h.col)}
                    title={`${path}:${h.line}:${h.col}`}
                  >
                    <span className="truncate">
                      {lead > 0 && '…'}
                      {h.text.slice(lead, h.start).trimStart()}
                      <mark className={`rounded-sm px-px text-ink ${showReplace && replace ? 'bg-[var(--diff-removed)] line-through' : 'bg-spark-tint'}`}>{h.text.slice(h.start, h.end)}</mark>
                      {showReplace && replace && <mark className="rounded-sm bg-[var(--diff-added)] px-px text-ink">{replace}</mark>}
                      {h.text.slice(h.end, h.end + 80)}
                    </span>
                  </button>
                );
              })}
          </div>
        ))}
      </div>
    </div>
  );
}
