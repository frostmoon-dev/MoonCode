import { monaco } from './setup';
import { basename, extname } from '../lib/path';

const NAMES: Record<string, string> = {
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  json: 'JSON',
  css: 'CSS',
  scss: 'SCSS',
  less: 'Less',
  html: 'HTML',
  markdown: 'Markdown',
  plaintext: 'Plain Text',
  python: 'Python',
  rust: 'Rust',
  go: 'Go',
  shell: 'Shell Script',
  yaml: 'YAML',
  xml: 'XML',
  sql: 'SQL',
};

let byExt: Map<string, string> | null = null;
let byName: Map<string, string> | null = null;

function index() {
  byExt = new Map();
  byName = new Map();
  for (const lang of monaco.languages.getLanguages()) {
    for (const ext of lang.extensions ?? []) if (!byExt.has(ext.toLowerCase())) byExt.set(ext.toLowerCase(), lang.id);
    for (const name of lang.filenames ?? []) byName.set(name.toLowerCase(), lang.id);
  }
}

/** Rebuilds the extension/filename lookup table after an extension registers new languages. */
export function refreshLanguageIndex() {
  index();
}

/** Monaco language id for a workspace path, from Monaco's own registry. */
export function languageForPath(path: string): string {
  if (!byExt || !byName) index();
  const name = basename(path).toLowerCase();
  return byName!.get(name) ?? byExt!.get(extname(path)) ?? 'plaintext';
}

export function languageLabel(id: string): string {
  if (NAMES[id]) return NAMES[id];
  const lang = monaco.languages.getLanguages().find((l) => l.id === id);
  return lang?.aliases?.[0] ?? id;
}
