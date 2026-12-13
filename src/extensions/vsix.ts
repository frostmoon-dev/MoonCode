/**
 * Browser-native VSIX (ZIP) extractor and VS Code declarative asset parsers
 * (JSONC, color themes, snippets). Uses the standard Web DecompressionStream API
 * so zero third-party zip packages are required and tests run directly in Node 22+.
 */

export interface MonacoTokenRule {
  token: string;
  foreground?: string;
  background?: string;
  fontStyle?: string;
}

export interface ConvertedTheme {
  base: 'vs' | 'vs-dark' | 'hc-black' | 'hc-light';
  colors: Record<string, string>;
  rules: MonacoTokenRule[];
  swatches: { bg: string; fg: string; accent: string };
}

export interface SnippetItem {
  name: string;
  prefixes: string[];
  body: string;
  description?: string;
}

const textDecoder = new TextDecoder('utf-8');

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const writePromise = writer.write(new Uint8Array(compressed)).then(() => writer.close());
  const chunks: Uint8Array[] = [];
  const reader = ds.readable.getReader();
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  await writePromise;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/**
 * Extracts files from a ZIP / VSIX archive into a map keyed by normalized relative path
 * (stripping the standard VS Code `extension/` prefix when present).
 */
export async function unzipVsix(bytes: Uint8Array): Promise<Map<string, Uint8Array>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Locate End of Central Directory record (signature 0x06054b50), searching backwards.
  const minPos = Math.max(0, bytes.byteLength - 65557);
  let eocd = -1;
  for (let i = bytes.byteLength - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) throw new Error('Invalid VSIX archive (missing ZIP directory).');

  const entryCount = view.getUint16(eocd + 10, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  const files = new Map<string, Uint8Array>();

  let pos = cdOffset;
  for (let i = 0; i < entryCount; i++) {
    if (pos + 46 > bytes.byteLength || view.getUint32(pos, true) !== 0x02014b50) {
      throw new Error('Corrupt VSIX central directory.');
    }
    const method = view.getUint16(pos + 10, true);
    const compSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);

    const rawName = textDecoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;

    if (rawName.endsWith('/')) continue;

    // Read local file header to find exact data start (extra field lengths may differ).
    if (localOffset + 30 > bytes.byteLength || view.getUint32(localOffset, true) !== 0x04034b50) continue;
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const slice = bytes.subarray(dataStart, dataStart + compSize);

    let data: Uint8Array;
    if (method === 0) data = slice.slice();
    else if (method === 8) data = await inflateRaw(slice);
    else continue;

    const normalized = rawName.replace(/^\/+/, '').replace(/^extension\//i, '');
    files.set(normalized, data);
  }

  return files;
}

/** Parses VS Code JSONC (strips // comments, block comments, and trailing commas). */
export function parseJsonc(text: string): unknown {
  let out = '';
  let inString = false;
  let escaped = false;
  let i = 0;

  while (i < text.length) {
    const ch = text[i];
    const next = text[i + 1];

    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      i++;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      i += 2;
      while (i < text.length && text[i] !== '\n') i++;
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i += 2;
      continue;
    }

    out += ch;
    i++;
  }

  // Remove trailing commas before } or ] (safe outside strings because valid JSON never has ",}" in strings without matching quotes — run lightweight pass).
  let cleaned = '';
  inString = false;
  escaped = false;
  for (let j = 0; j < out.length; j++) {
    const ch = out[j];
    if (inString) {
      cleaned += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      cleaned += ch;
      continue;
    }
    if (ch === ',') {
      let k = j + 1;
      while (k < out.length && /\s/.test(out[k])) k++;
      if (out[k] === '}' || out[k] === ']') continue;
    }
    cleaned += ch;
  }

  return JSON.parse(cleaned.replace(/^\uFEFF/, ''));
}

/** Maps common TextMate scopes to Monaco's built-in Monarch token identifiers. */
const SCOPE_TO_MONACO: [string, string[]][] = [
  ['comment', ['comment']],
  ['string.regexp', ['regexp']],
  ['string', ['string']],
  ['constant.numeric', ['number']],
  ['constant.language', ['constant', 'keyword']],
  ['constant.character.escape', ['string.escape']],
  ['constant', ['constant']],
  ['keyword.control', ['keyword.flow', 'keyword']],
  ['keyword.operator', ['operator']],
  ['keyword', ['keyword']],
  ['storage', ['storage', 'keyword']],
  ['entity.name.function', ['identifier.function']],
  ['support.function', ['identifier.function']],
  ['entity.name.type', ['type', 'type.identifier']],
  ['entity.name.class', ['type', 'type.identifier']],
  ['support.type', ['type']],
  ['support.class', ['type']],
  ['entity.name.tag', ['tag', 'metatag']],
  ['entity.other.attribute-name', ['attribute.name']],
  ['support.type.property-name.json', ['string.key.json', 'key']],
  ['variable.language', ['variable.predefined']],
  ['variable', ['variable', 'identifier']],
  ['punctuation', ['delimiter']],
  ['markup.heading', ['markup.heading']],
];

function stripHash(hex?: string): string | undefined {
  if (!hex || typeof hex !== 'string') return undefined;
  const clean = hex.trim().replace(/^#/, '');
  return /^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(clean) ? clean : undefined;
}

interface RawTokenColor {
  scope?: string | string[];
  settings?: { foreground?: string; background?: string; fontStyle?: string };
}

interface RawTheme {
  type?: string;
  colors?: Record<string, string>;
  tokenColors?: RawTokenColor[];
}

/** Converts a VS Code JSON color theme into Monaco's standalone theme format. */
export function convertVscodeTheme(raw: unknown, uiTheme?: string): ConvertedTheme {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as RawTheme;
  const base: ConvertedTheme['base'] =
    uiTheme === 'vs' || obj.type === 'light'
      ? 'vs'
      : uiTheme === 'hc-light' || obj.type === 'hcLight'
        ? 'hc-light'
        : uiTheme === 'hc-black' || obj.type === 'hc'
          ? 'hc-black'
          : 'vs-dark';

  const colors: Record<string, string> = {};
  if (obj.colors && typeof obj.colors === 'object') {
    for (const [k, v] of Object.entries(obj.colors)) {
      if (typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v.trim())) {
        colors[k] = v.trim();
      }
    }
  }

  const rules: MonacoTokenRule[] = [];
  const seen = new Set<string>();
  const addRule = (token: string, fg?: string, bg?: string, fontStyle?: string) => {
    if (!fg && !bg && !fontStyle) return;
    if (seen.has(token)) return;
    seen.add(token);
    const rule: MonacoTokenRule = { token };
    if (fg) rule.foreground = fg;
    if (bg) rule.background = bg;
    if (fontStyle !== undefined) rule.fontStyle = fontStyle;
    rules.push(rule);
  };

  const fgRoot = stripHash(colors['editor.foreground']);
  if (fgRoot) addRule('', fgRoot);

  const tokenColors = Array.isArray(obj.tokenColors) ? obj.tokenColors : [];
  for (const tc of tokenColors) {
    const fg = stripHash(tc.settings?.foreground);
    const bg = stripHash(tc.settings?.background);
    const fs = typeof tc.settings?.fontStyle === 'string' ? tc.settings.fontStyle : undefined;
    if (!fg && !bg && !fs) continue;

    const scopes = Array.isArray(tc.scope)
      ? tc.scope
      : typeof tc.scope === 'string'
        ? tc.scope.split(',').map((s) => s.trim())
        : [''];

    for (const scope of scopes) {
      if (!scope) {
        addRule('', fg, bg, fs);
        continue;
      }
      for (const [prefix, monacoTokens] of SCOPE_TO_MONACO) {
        if (scope === prefix || scope.startsWith(`${prefix}.`)) {
          for (const mt of monacoTokens) addRule(mt, fg, bg, fs);
        }
      }
    }
  }

  const opaqueHex = (c?: string) => (c && /^#[0-9a-fA-F]{6}$/.test(c) ? c : undefined);
  const isLight = base === 'vs' || base === 'hc-light';
  const bgSwatch = opaqueHex(colors['editor.background']) ?? colors['editor.background'] ?? (isLight ? '#ffffff' : '#1e1e1e');
  const fgSwatch = opaqueHex(colors['editor.foreground']) ?? colors['editor.foreground'] ?? (isLight ? '#1e1e1e' : '#d4d4d4');
  const kwRule = rules.find((r) => r.token === 'keyword' && r.foreground);
  const accentSwatch =
    opaqueHex(colors['editorCursor.foreground']) ??
    opaqueHex(colors['focusBorder']) ??
    (kwRule?.foreground ? `#${kwRule.foreground.slice(0, 6)}` : '#89a6b8');

  return {
    base,
    colors,
    rules,
    swatches: { bg: bgSwatch, fg: fgSwatch, accent: accentSwatch },
  };
}

/** Parses a VS Code snippets JSON file into normalized snippet entries. */
export function parseVscodeSnippets(raw: unknown): SnippetItem[] {
  if (!raw || typeof raw !== 'object') return [];
  const out: SnippetItem[] = [];
  for (const [name, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object') continue;
    const item = val as { prefix?: string | string[]; body?: string | string[]; description?: string };
    const prefixes = Array.isArray(item.prefix)
      ? item.prefix.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
      : typeof item.prefix === 'string' && item.prefix.trim()
        ? [item.prefix.trim()]
        : [];
    const body = Array.isArray(item.body)
      ? item.body.join('\n')
      : typeof item.body === 'string'
        ? item.body
        : '';
    if (!prefixes.length || !body) continue;
    out.push({
      name,
      prefixes,
      body,
      description: typeof item.description === 'string' ? item.description : undefined,
    });
  }
  return out;
}

/** Resolves a relative asset path inside a VSIX file map (e.g. "./themes/dark.json" -> "themes/dark.json"). */
export function resolveVsixPath(baseFile: string, rel: string): string {
  const parts = baseFile.includes('/') ? baseFile.split('/').slice(0, -1) : [];
  for (const seg of rel.replace(/\\/g, '/').split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return parts.join('/');
}

export interface ConvertedIconTheme {
  /** Maps icon definition id -> data URI (svg/png). */
  icons: Record<string, string>;
  file?: string;
  folder?: string;
  folderExpanded?: string;
  fileNames: Record<string, string>;
  fileExtensions: Record<string, string>;
  folderNames: Record<string, string>;
  folderNamesExpanded: Record<string, string>;
}

export interface ConvertedLanguageConfig {
  comments?: { lineComment?: string; blockComment?: [string, string] };
  brackets?: [string, string][];
  autoClosingPairs?: { open: string; close: string; notIn?: string[] }[];
  surroundingPairs?: { open: string; close: string }[];
}

export interface PackageManifest {
  main?: string;
  browser?: string;
  contributes?: {
    themes?: { id?: string; label?: string; uiTheme?: string; path?: string }[];
    iconThemes?: { id?: string; label?: string; path?: string }[];
    snippets?: { language?: string; path?: string }[];
    languages?: { id?: string; aliases?: string[]; extensions?: string[]; filenames?: string[]; configuration?: string }[];
  };
}

/** Returns true when a VS Code package.json declares themes, icon themes, snippets, or file-mapped languages MoonCode can run. */
export function hasSupportedBrowserContributions(pkg: PackageManifest): boolean {
  const c = pkg.contributes;
  if (!c) return false;
  if (Array.isArray(c.themes) && c.themes.some((t) => !!t.path)) return true;
  if (Array.isArray(c.iconThemes) && c.iconThemes.some((t) => !!t.path)) return true;
  if (Array.isArray(c.snippets) && c.snippets.some((s) => !!s.language && !!s.path)) return true;
  if (Array.isArray(c.languages) && c.languages.some((l) => !!l.id && !!(l.extensions?.length || l.filenames?.length || l.configuration))) return true;
  return false;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function lowercaseKeys(rec: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!rec || typeof rec !== 'object') return out;
  for (const [k, v] of Object.entries(rec as Record<string, unknown>)) {
    if (typeof v === 'string' && v) out[k.toLowerCase()] = v;
  }
  return out;
}

/** Converts a VS Code file icon theme JSON + embedded SVG/PNG assets inside a VSIX into a lightweight lookup map. */
export function parseVscodeIconTheme(
  raw: unknown,
  themeFilePath: string,
  files: Map<string, Uint8Array>,
): ConvertedIconTheme | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const defs = obj.iconDefinitions as Record<string, { iconPath?: string }> | undefined;
  if (!defs || typeof defs !== 'object') return null;

  const file = typeof obj.file === 'string' ? obj.file : undefined;
  const folder = typeof obj.folder === 'string' ? obj.folder : undefined;
  const folderExpanded = typeof obj.folderExpanded === 'string' ? obj.folderExpanded : undefined;
  const fileNames = lowercaseKeys(obj.fileNames);
  const fileExtensions = lowercaseKeys(obj.fileExtensions);
  const folderNames = lowercaseKeys(obj.folderNames);
  const folderNamesExpanded = lowercaseKeys(obj.folderNamesExpanded);

  const referenced = new Set<string>();
  if (file) referenced.add(file);
  if (folder) referenced.add(folder);
  if (folderExpanded) referenced.add(folderExpanded);
  for (const v of Object.values(folderNames)) referenced.add(v);
  for (const v of Object.values(folderNamesExpanded)) referenced.add(v);
  for (const v of Object.values(fileNames)) referenced.add(v);
  for (const v of Object.values(fileExtensions)) referenced.add(v);

  const icons: Record<string, string> = {};
  let count = 0;
  for (const id of referenced) {
    if (count >= 2000) break;
    const iconPath = defs[id]?.iconPath;
    if (typeof iconPath !== 'string' || !iconPath) continue;
    const resolved = resolveVsixPath(themeFilePath, iconPath);
    const bytes = files.get(resolved);
    if (!bytes || bytes.byteLength > 64 * 1024) continue;
    const lower = resolved.toLowerCase();
    const mime = lower.endsWith('.svg')
      ? 'image/svg+xml'
      : lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
          ? 'image/webp'
          : null;
    if (!mime) continue;
    icons[id] = `data:${mime};base64,${bytesToBase64(bytes)}`;
    count++;
  }

  if (!count) return null;
  return { icons, file, folder, folderExpanded, fileNames, fileExtensions, folderNames, folderNamesExpanded };
}

/** Resolves a file or folder icon data URI from an active VS Code icon theme. */
export function resolveIconFromTheme(
  theme: ConvertedIconTheme,
  name: string,
  kind: 'file' | 'dir',
  open = false,
): string | null {
  const lower = name.toLowerCase();
  if (kind === 'dir') {
    const id = (open ? theme.folderNamesExpanded[lower] : undefined) ?? theme.folderNames[lower] ?? (open ? theme.folderExpanded : undefined) ?? theme.folder;
    return id ? (theme.icons[id] ?? null) : null;
  }
  const byName = theme.fileNames[lower];
  if (byName && theme.icons[byName]) return theme.icons[byName];
  // Match multi-part extensions first (e.g. "d.ts", "spec.ts"), then final extension ("ts").
  const parts = lower.split('.');
  for (let i = 1; i < parts.length; i++) {
    const ext = parts.slice(i).join('.');
    const id = theme.fileExtensions[ext];
    if (id && theme.icons[id]) return theme.icons[id];
  }
  return theme.file ? (theme.icons[theme.file] ?? null) : null;
}

/** Converts a VS Code language-configuration.json file into Monaco's language configuration shape. */
export function parseLanguageConfiguration(raw: unknown): ConvertedLanguageConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const out: ConvertedLanguageConfig = {};
  let hasAny = false;

  if (obj.comments && typeof obj.comments === 'object') {
    const c = obj.comments as { lineComment?: unknown; blockComment?: unknown };
    const comments: ConvertedLanguageConfig['comments'] = {};
    if (typeof c.lineComment === 'string') comments.lineComment = c.lineComment;
    if (Array.isArray(c.blockComment) && c.blockComment.length === 2 && c.blockComment.every((x) => typeof x === 'string')) {
      comments.blockComment = [c.blockComment[0] as string, c.blockComment[1] as string];
    }
    if (comments.lineComment || comments.blockComment) {
      out.comments = comments;
      hasAny = true;
    }
  }

  const parsePairs = (val: unknown): [string, string][] =>
    Array.isArray(val)
      ? val.filter((p): p is [string, string] => Array.isArray(p) && p.length === 2 && typeof p[0] === 'string' && typeof p[1] === 'string')
      : [];

  const brackets = parsePairs(obj.brackets);
  if (brackets.length) {
    out.brackets = brackets;
    hasAny = true;
  }

  if (Array.isArray(obj.autoClosingPairs)) {
    const pairs: { open: string; close: string; notIn?: string[] }[] = [];
    for (const p of obj.autoClosingPairs) {
      if (Array.isArray(p) && p.length === 2 && typeof p[0] === 'string' && typeof p[1] === 'string') {
        pairs.push({ open: p[0], close: p[1] });
      } else if (p && typeof p === 'object') {
        const o = p as { open?: unknown; close?: unknown; notIn?: unknown };
        if (typeof o.open === 'string' && typeof o.close === 'string') {
          pairs.push({
            open: o.open,
            close: o.close,
            notIn: Array.isArray(o.notIn) ? o.notIn.filter((x): x is string => typeof x === 'string') : undefined,
          });
        }
      }
    }
    if (pairs.length) {
      out.autoClosingPairs = pairs;
      hasAny = true;
    }
  }

  if (Array.isArray(obj.surroundingPairs)) {
    const pairs: { open: string; close: string }[] = [];
    for (const p of obj.surroundingPairs) {
      if (Array.isArray(p) && p.length === 2 && typeof p[0] === 'string' && typeof p[1] === 'string') {
        pairs.push({ open: p[0], close: p[1] });
      } else if (p && typeof p === 'object') {
        const o = p as { open?: unknown; close?: unknown };
        if (typeof o.open === 'string' && typeof o.close === 'string') pairs.push({ open: o.open, close: o.close });
      }
    }
    if (pairs.length) {
      out.surroundingPairs = pairs;
      hasAny = true;
    }
  }

  return hasAny ? out : null;
}
