import { Settings2 } from 'lucide-react';
import { useStore } from '../../store';
import type { FlairSettings } from '../../store/flairSlice';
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

export function ExtensionsView() {
  const flair = useStore((s) => s.flair);
  const setFlair = useStore((s) => s.setFlair);
  const showView = useStore((s) => s.showView);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-auto px-4 pt-1 pb-8">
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
  );
}
