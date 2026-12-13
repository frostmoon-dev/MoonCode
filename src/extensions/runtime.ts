/**
 * Extension storage (IndexedDB via idb-keyval) and live Monaco activation
 * for installed Open VSX extensions (themes, snippets, language registrations).
 */
import { get as idbGet, set as idbSet } from 'idb-keyval';
import type { IDisposable } from 'monaco-editor';
import { monaco } from '../monaco/setup';
import { refreshLanguageIndex } from '../monaco/languages';
import { setExternalEditorTheme } from '../themes/editorTheme';
import { downloadVsix, getOpenVsxExtension, type MarketplaceExtension } from './openVsx';
import { convertVscodeTheme, parseJsonc, parseVscodeSnippets, resolveVsixPath, unzipVsix, type ConvertedTheme, type SnippetItem } from './vsix';

const STORAGE_KEY = 'mooncode:extensions:v1';

export interface InstalledTheme {
  /** Unique theme id: `${extensionId}::${index}`. */
  id: string;
  label: string;
  uiTheme: string;
  theme: ConvertedTheme;
}

export interface InstalledSnippetSet {
  language: string;
  items: SnippetItem[];
}

export interface InstalledLanguage {
  id: string;
  aliases?: string[];
  extensions?: string[];
  filenames?: string[];
}

export interface InstalledExtension {
  id: string;
  namespace: string;
  name: string;
  displayName: string;
  description: string;
  version: string;
  iconUrl: string | null;
  url: string;
  installedAt: number;
  enabled: boolean;
  themes: InstalledTheme[];
  snippets: InstalledSnippetSet[];
  languages: InstalledLanguage[];
  /** True when the VSIX declares a JS/Node entry point that requires the VS Code Extension Host. */
  hasCodeEntry: boolean;
}

interface PackageManifest {
  main?: string;
  browser?: string;
  contributes?: {
    themes?: { id?: string; label?: string; uiTheme?: string; path?: string }[];
    snippets?: { language?: string; path?: string }[];
    languages?: { id?: string; aliases?: string[]; extensions?: string[]; filenames?: string[] }[];
  };
}

const decoder = new TextDecoder('utf-8');

function readJsonFromVsix(files: Map<string, Uint8Array>, filePath: string): unknown {
  const bytes = files.get(filePath);
  if (!bytes) return null;
  try {
    return parseJsonc(decoder.decode(bytes));
  } catch {
    return null;
  }
}

/** Resolves VS Code theme JSON `"include"` inheritance chains inside a VSIX. */
function loadThemeWithIncludes(files: Map<string, Uint8Array>, themePath: string, depth = 0): Record<string, unknown> | null {
  if (depth > 5) return null;
  const raw = readJsonFromVsix(files, themePath);
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.include !== 'string') return obj;

  const basePath = resolveVsixPath(themePath, obj.include);
  const base = loadThemeWithIncludes(files, basePath, depth + 1);
  if (!base) return obj;

  const baseColors = (base.colors && typeof base.colors === 'object' ? base.colors : {}) as Record<string, unknown>;
  const ownColors = (obj.colors && typeof obj.colors === 'object' ? obj.colors : {}) as Record<string, unknown>;
  const baseTokens = Array.isArray(base.tokenColors) ? base.tokenColors : [];
  const ownTokens = Array.isArray(obj.tokenColors) ? obj.tokenColors : [];

  return {
    ...base,
    ...obj,
    colors: { ...baseColors, ...ownColors },
    tokenColors: [...baseTokens, ...ownTokens],
  };
}

export async function loadInstalledExtensions(): Promise<InstalledExtension[]> {
  try {
    const list = await idbGet<InstalledExtension[]>(STORAGE_KEY);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function saveInstalledExtensions(list: InstalledExtension[]): Promise<void> {
  await idbSet(STORAGE_KEY, list);
}

/** Downloads, unpacks, and extracts declarative assets from an Open VSX extension. */
export async function fetchAndUnpackExtension(ext: MarketplaceExtension): Promise<InstalledExtension> {
  let downloadUrl = ext.downloadUrl;
  let meta = ext;
  if (!downloadUrl) {
    meta = await getOpenVsxExtension(ext.namespace, ext.name);
    downloadUrl = meta.downloadUrl;
  }
  if (!downloadUrl) throw new Error(`${ext.displayName} does not have a downloadable VSIX package.`);

  const bytes = await downloadVsix(downloadUrl);
  const files = await unzipVsix(bytes);

  const pkg = (readJsonFromVsix(files, 'package.json') ?? {}) as PackageManifest;
  const contributes = pkg.contributes ?? {};

  const themes: InstalledTheme[] = [];
  for (const [idx, t] of (contributes.themes ?? []).entries()) {
    if (!t.path) continue;
    const resolved = resolveVsixPath('package.json', t.path);
    const merged = loadThemeWithIncludes(files, resolved);
    if (!merged) continue;
    const label = t.label?.trim() || t.id?.trim() || `${meta.displayName} ${idx + 1}`;
    themes.push({
      id: `${meta.id}::${idx}`,
      label,
      uiTheme: t.uiTheme ?? 'vs-dark',
      theme: convertVscodeTheme(merged, t.uiTheme),
    });
  }

  const snippets: InstalledSnippetSet[] = [];
  for (const s of contributes.snippets ?? []) {
    if (!s.language || !s.path) continue;
    const resolved = resolveVsixPath('package.json', s.path);
    const raw = readJsonFromVsix(files, resolved);
    const items = parseVscodeSnippets(raw);
    if (items.length) snippets.push({ language: s.language, items });
  }

  const languages: InstalledLanguage[] = [];
  for (const l of contributes.languages ?? []) {
    if (!l.id) continue;
    if (!l.extensions?.length && !l.filenames?.length) continue;
    languages.push({
      id: l.id,
      aliases: l.aliases,
      extensions: l.extensions,
      filenames: l.filenames,
    });
  }

  return {
    id: meta.id,
    namespace: meta.namespace,
    name: meta.name,
    displayName: meta.displayName,
    description: meta.description,
    version: meta.version,
    iconUrl: meta.iconUrl,
    url: meta.url,
    installedAt: Date.now(),
    enabled: true,
    themes,
    snippets,
    languages,
    hasCodeEntry: !!(pkg.main || pkg.browser),
  };
}

/* ---------- Live Monaco registration ---------- */

let activeDisposables: IDisposable[] = [];
const registeredLanguages = new Set<string>();

/** Syncs all enabled installed extensions (snippets, languages, and active color theme) with Monaco. */
export function syncExtensionsToMonaco(installed: InstalledExtension[], activeThemeId: string | null) {
  for (const d of activeDisposables) d.dispose();
  activeDisposables = [];

  // 1. Register snippets & languages for enabled extensions.
  let registeredNewLang = false;
  for (const ext of installed) {
    if (!ext.enabled) continue;

    for (const lang of ext.languages) {
      if (!registeredLanguages.has(lang.id)) {
        const exists = monaco.languages.getLanguages().some((l) => l.id === lang.id);
        if (!exists) {
          monaco.languages.register({
            id: lang.id,
            aliases: lang.aliases,
            extensions: lang.extensions,
            filenames: lang.filenames,
          });
          registeredNewLang = true;
        }
        registeredLanguages.add(lang.id);
      }
    }

    for (const set of ext.snippets) {
      const disposable = monaco.languages.registerCompletionItemProvider(set.language, {
        provideCompletionItems(model, position) {
          const word = model.getWordUntilPosition(position);
          const range = {
            startLineNumber: position.lineNumber,
            endLineNumber: position.lineNumber,
            startColumn: word.startColumn,
            endColumn: word.endColumn,
          };
          const suggestions = set.items.flatMap((sn) =>
            sn.prefixes.map((prefix) => ({
              label: prefix,
              kind: monaco.languages.CompletionItemKind.Snippet,
              detail: `${sn.name} (${ext.displayName})`,
              documentation: sn.description ?? sn.body,
              insertText: sn.body,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              range,
            })),
          );
          return { suggestions };
        },
      });
      activeDisposables.push(disposable);
    }
  }
  if (registeredNewLang) refreshLanguageIndex();

  // 2. Apply active external color theme (if enabled), else restore MoonCode's default palette.
  let selectedTheme: InstalledTheme | null = null;
  if (activeThemeId) {
    for (const ext of installed) {
      if (!ext.enabled) continue;
      const found = ext.themes.find((t) => t.id === activeThemeId);
      if (found) {
        selectedTheme = found;
        break;
      }
    }
  }
  setExternalEditorTheme(selectedTheme?.theme ?? null);
}
