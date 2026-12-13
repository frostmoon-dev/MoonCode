import { motion } from 'motion/react';
import { Paintbrush } from 'lucide-react';
import { useStore } from '../../store';
import type { FlairSettings } from '../../store/flairSlice';
import { Toggle } from '../ui/Toggle';

const TOGGLES: { key: keyof FlairSettings; name: string; description: string }[] = [
  { key: 'bracketColors', name: 'Bracket Pair Colorizer', description: 'Color matching brackets by nesting depth.' },
  { key: 'minimap', name: 'Minimap', description: 'Code overview on the right edge of the editor.' },
  { key: 'stickyScroll', name: 'Sticky Scroll', description: 'Pin the current scope header while scrolling.' },
  { key: 'wordWrap', name: 'Word Wrap', description: 'Wrap long lines at the editor width.' },
  { key: 'formatOnSave', name: 'Format on Save', description: 'Run the document formatter before saving.' },
];

const LANGS = [
  ['TypeScript & JavaScript', 'IntelliSense, diagnostics, go to definition, rename'],
  ['JSON', 'Schema-aware validation and formatting'],
  ['CSS / SCSS / Less', 'Completions, color decorators, validation'],
  ['HTML', 'Tag completion, formatting'],
  ['Markdown, Python, Rust, Go, YAML…', 'Syntax highlighting for 80+ languages'],
];

export function ExtensionsView() {
  const flair = useStore((s) => s.flair);
  const setFlair = useStore((s) => s.setFlair);
  const showView = useStore((s) => s.showView);

  return (
    <div className="min-h-0 flex-1 overflow-auto px-3 pb-6">
      <motion.button
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => showView('flair')}
        className="mb-4 flex w-full items-center gap-3 rounded-lg border border-accent/40 bg-gradient-to-br from-accent/15 to-transparent p-3 text-left"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-fg">
          <Paintbrush className="h-4.5 w-4.5" />
        </span>
        <span>
          <span className="block text-[13px] font-semibold text-fg">Theme & Flair</span>
          <span className="block text-[11.5px] text-muted">Themes, glass, glow, fonts and motion, live.</span>
        </span>
      </motion.button>

      <h3 className="mb-1 text-[11px] font-bold tracking-wide text-fg/80 uppercase">Editor features</h3>
      <div className="mb-4 divide-y divide-line">
        {TOGGLES.map((t) => (
          <Toggle key={t.key} label={t.name} description={t.description} checked={!!flair[t.key]} onChange={(v) => setFlair({ [t.key]: v })} />
        ))}
      </div>

      <h3 className="mb-1 text-[11px] font-bold tracking-wide text-fg/80 uppercase">Built-in language support</h3>
      <ul className="space-y-1.5">
        {LANGS.map(([name, desc]) => (
          <li key={name} className="rounded-md border border-line bg-surface-2/60 px-2.5 py-2">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] text-fg">{name}</span>
              <span className="rounded bg-success/15 px-1.5 text-[10px] text-success">Enabled</span>
            </div>
            <p className="text-[11px] text-muted">{desc}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
