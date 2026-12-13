import { Command } from 'cmdk';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, CornerDownLeft, Hash } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useStore } from '../../store';
import { getCommands } from '../../commands/registry';
import { fuzzyMatch } from '../../lib/fuzzy';
import { FileIcon } from '../../lib/fileIcon';
import { basename, dirname } from '../../lib/path';
import { activeEditor } from '../../monaco/editorRegistry';
import { Kbd } from '../ui/Kbd';

const MAX_ITEMS = 60;

function Highlight({ text, indices, offset = 0 }: { text: string; indices: number[]; offset?: number }) {
  const set = new Set(indices.map((i) => i - offset));
  const parts: ReactNode[] = [];
  for (let i = 0; i < text.length; i++) {
    parts.push(
      set.has(i) ? (
        <span key={i} className="font-semibold text-accent">
          {text[i]}
        </span>
      ) : (
        text[i]
      ),
    );
  }
  return <>{parts}</>;
}

const ITEM =
  'flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] text-fg/90 data-[selected=true]:bg-accent/15 data-[selected=true]:text-fg';

export function CommandPalette() {
  const palette = useStore((s) => s.palette);
  const close = useStore((s) => s.closePalette);
  const entries = useStore((s) => s.entries);
  const groups = useStore((s) => s.groups);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (palette.open) setQuery(palette.mode === 'commands' ? '>' : '');
  }, [palette.open, palette.mode]);

  const mode = query.startsWith('>') ? 'commands' : query.startsWith(':') ? 'line' : 'files';
  const term = mode === 'files' ? query.trim() : query.slice(1).trim();

  const commands = useMemo(() => (palette.open ? getCommands() : []), [palette.open]);

  const commandResults = useMemo(() => {
    if (mode !== 'commands') return [];
    return commands
      .map((c) => ({ c, label: `${c.category}: ${c.title}`, m: fuzzyMatch(term, `${c.category}: ${c.title}`) }))
      .filter((x) => x.m)
      .sort((a, b) => (term ? b.m!.score - a.m!.score : a.label.localeCompare(b.label)))
      .slice(0, MAX_ITEMS);
  }, [commands, term, mode]);

  const fileResults = useMemo(() => {
    if (mode !== 'files') return [];
    const files = Object.values(entries).filter((n) => n.kind === 'file');
    if (!term) {
      // Empty query: open editors first, then everything else alphabetically.
      const open = [...new Set(groups.flatMap((g) => g.tabs.map((t) => t.path)))];
      const rest = files.map((f) => f.path).filter((p) => !open.includes(p)).sort();
      return [...open, ...rest].slice(0, MAX_ITEMS).map((path) => ({ path, m: { score: 0, indices: [] as number[] }, open: open.includes(path) }));
    }
    return files
      .map((f) => ({ path: f.path, m: fuzzyMatch(term, f.path), open: false }))
      .filter((x) => x.m)
      .sort((a, b) => b.m!.score - a.m!.score)
      .slice(0, MAX_ITEMS);
  }, [entries, groups, term, mode]);

  const lineNumber = mode === 'line' ? parseInt(term, 10) : NaN;

  const run = (fn: () => void | Promise<void>) => {
    close();
    // Let the palette close (and focus return) before running.
    requestAnimationFrame(() => void fn());
  };

  return (
    <AnimatePresence>
      {palette.open && (
        <motion.div
          className="fixed inset-0 z-40 flex justify-center bg-black/25 pt-[10vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={close}
        >
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            onMouseDown={(e) => e.stopPropagation()}
            className="h-fit w-[min(640px,92vw)]"
          >
            <Command
              label="Command Palette"
              shouldFilter={false}
              loop
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  close();
                }
              }}
              className="glass overflow-hidden rounded-xl border border-line bg-elevated shadow-[0_24px_80px_-12px_rgba(0,0,0,0.6)]"
            >
              <div className="flex items-center gap-2 border-b border-line px-3">
                {mode === 'commands' ? <ChevronRight className="h-4 w-4 text-accent" /> : mode === 'line' ? <Hash className="h-4 w-4 text-accent" /> : null}
                <Command.Input
                  autoFocus
                  value={query}
                  onValueChange={setQuery}
                  placeholder="Search files by name (type > for commands, : to go to a line)"
                  className="h-11 flex-1 bg-transparent text-[14px] text-fg outline-none placeholder:text-muted"
                />
              </div>
              <Command.List className="max-h-[min(420px,60vh)] overflow-auto p-1.5">
                {mode === 'line' ? (
                  <Command.Item
                    value="goto-line"
                    className={ITEM}
                    disabled={!Number.isFinite(lineNumber)}
                    onSelect={() =>
                      run(() => {
                        const ed = activeEditor();
                        if (!ed) return;
                        const pos = { lineNumber, column: 1 };
                        ed.setPosition(pos);
                        ed.revealLineInCenter(lineNumber);
                        ed.focus();
                      })
                    }
                  >
                    <Hash className="h-4 w-4 text-muted" />
                    {Number.isFinite(lineNumber) ? `Go to line ${lineNumber}` : 'Type a line number to go to'}
                    {!activeEditor() && <span className="text-muted"> (no active editor)</span>}
                  </Command.Item>
                ) : (
                  <Command.Empty className="px-3 py-6 text-center text-[12.5px] text-muted">No matching {mode === 'commands' ? 'commands' : 'files'}.</Command.Empty>
                )}

                {mode === 'commands' &&
                  commandResults.map(({ c, label, m }) => (
                    <Command.Item key={c.id} value={c.id} className={ITEM} onSelect={() => run(c.run)}>
                      <span className="flex-1 truncate">
                        <Highlight text={label} indices={m!.indices} />
                      </span>
                      {(c.keybinding || c.hint) && <Kbd keys={(c.keybinding || c.hint)!} />}
                    </Command.Item>
                  ))}

                {mode === 'files' &&
                  fileResults.map(({ path, m, open }) => {
                    const name = basename(path);
                    const dir = dirname(path);
                    const nameStart = path.length - name.length;
                    return (
                      <Command.Item key={path} value={path} className={ITEM} onSelect={() => run(() => useStore.getState().openFile(path))}>
                        <FileIcon path={path} />
                        <span className="truncate">
                          <Highlight text={name} indices={m!.indices} offset={nameStart} />
                        </span>
                        <span className="truncate text-[11.5px] text-muted">
                          <Highlight text={dir} indices={m!.indices.filter((i) => i < nameStart)} />
                        </span>
                        <span className="flex-1" />
                        {open && <span className="text-[10.5px] text-muted">open</span>}
                      </Command.Item>
                    );
                  })}
              </Command.List>
              <div className="flex items-center gap-3 border-t border-line px-3 py-1.5 text-[11px] text-muted">
                <span className="flex items-center gap-1">
                  <CornerDownLeft className="h-3 w-3" /> select
                </span>
                <span>↑↓ navigate</span>
                <span>esc close</span>
                <span className="flex-1" />
                <span>
                  <Kbd keys="mod+p" /> files · <Kbd keys="mod+shift+p" /> commands
                </span>
              </div>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
