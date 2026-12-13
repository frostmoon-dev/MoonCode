/**
 * Keeps one Monaco model per loaded workspace file, in step with the store.
 * Models exist even for files that aren't open, so the TypeScript service can
 * resolve imports and report problems workspace-wide.
 */
import { monaco } from './setup';
import { useStore } from '../store';
import { getProvider } from '../store/fsSlice';
import type { Problem } from '../store/types';
import { languageForPath } from './languages';

const ROOT = '/workspace/';
const TS_SOURCE_RE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|d\.ts)$/i;
const MAX_PRELOAD_FILES = 200;

export const uriFor = (path: string) => monaco.Uri.file(ROOT + path);
export const pathFromUri = (uri: monaco.Uri): string | null =>
  uri.scheme === 'file' && uri.path.startsWith(ROOT) ? uri.path.slice(ROOT.length) : null;

export function getModel(path: string) {
  return monaco.editor.getModel(uriFor(path));
}

let pkgExtraLibDisposables: monaco.IDisposable[] = [];
let preloadSeq = 0;

function syncPackageAmbientStubs(pkgJsonText: string) {
  for (const d of pkgExtraLibDisposables) d.dispose();
  pkgExtraLibDisposables = [];

  try {
    const pkg = JSON.parse(pkgJsonText) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    const names = new Set([
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.devDependencies ?? {}),
      ...Object.keys(pkg.peerDependencies ?? {}),
    ]);
    // React already has real bundled types in reactTypes.ts.
    names.delete('react');
    names.delete('react-dom');
    const lines: string[] = [];
    for (const name of names) {
      if (name.startsWith('@types/')) continue;
      lines.push(`declare module '${name}' { const value: any; export default value; export * from '${name}/*'; }`);
      lines.push(`declare module '${name}/*' { const value: any; export default value; }`);
    }
    if (!lines.length) return;
    const dts = lines.join('\n');
    const uri = 'file:///node_modules/@mooncode/workspace-deps.d.ts';
    pkgExtraLibDisposables = [
      monaco.typescript.typescriptDefaults.addExtraLib(dts, uri),
      monaco.typescript.javascriptDefaults.addExtraLib(dts, uri),
    ];
  } catch {
    /* ignore invalid package.json */
  }
}

async function preloadWorkspaceModels(seq: number) {
  const provider = getProvider();
  if (!provider) return;
  const { entries } = useStore.getState();

  // Register ambient stubs for packages declared in package.json so browser-cloned repos without node_modules don't show false import errors.
  if (entries['package.json']?.kind === 'file') {
    const pkgText = entries['package.json'].content ?? (await provider.readFile('package.json').catch(() => ''));
    if (seq !== preloadSeq) return;
    if (pkgText) syncPackageAmbientStubs(pkgText);
  }

  // Load unloaded TS/JS files straight into Monaco models so relative imports (./store, ../lib/motion, etc.) resolve workspace-wide.
  const candidates = Object.values(entries)
    .filter((n) => n.kind === 'file' && n.content === undefined && TS_SOURCE_RE.test(n.path))
    .slice(0, MAX_PRELOAD_FILES);

  for (const node of candidates) {
    if (seq !== preloadSeq) return;
    const uri = uriFor(node.path);
    if (monaco.editor.getModel(uri)) continue;
    try {
      const text = await provider.readFile(node.path);
      if (seq !== preloadSeq) return;
      if (!monaco.editor.getModel(uri)) {
        monaco.editor.createModel(text, languageForPath(node.path), uri);
      }
    } catch {
      /* skip unreadable or binary files */
    }
  }
}

function sync() {
  const { entries } = useStore.getState();
  const liveFiles = new Set<string>();
  for (const node of Object.values(entries)) {
    if (node.kind !== 'file') continue;
    liveFiles.add(node.path);
    if (node.content === undefined) continue;
    const uri = uriFor(node.path);
    const model = monaco.editor.getModel(uri);
    if (!model) {
      monaco.editor.createModel(node.content, languageForPath(node.path), uri);
    } else if (model.getValue() !== node.content) {
      // External change (revert, replace-all, terminal edit): apply as an undoable edit.
      model.pushEditOperations([], [{ range: model.getFullModelRange(), text: node.content }], () => null);
    }
  }
  for (const model of monaco.editor.getModels()) {
    const path = pathFromUri(model.uri);
    if (path !== null && !liveFiles.has(path)) model.dispose();
  }
}

const SEVERITY: Record<number, Problem['severity'] | undefined> = {
  [monaco.MarkerSeverity.Error]: 'error',
  [monaco.MarkerSeverity.Warning]: 'warning',
  [monaco.MarkerSeverity.Info]: 'info',
};

function collectProblems() {
  const problems: Problem[] = [];
  for (const m of monaco.editor.getModelMarkers({})) {
    const path = pathFromUri(m.resource);
    const severity = SEVERITY[m.severity];
    if (path === null || !severity) continue;
    problems.push({
      path,
      severity,
      message: m.message,
      line: m.startLineNumber,
      col: m.startColumn,
      source: m.source,
      code: typeof m.code === 'string' ? m.code : m.code?.value,
    });
  }
  problems.sort((a, b) => a.path.localeCompare(b.path) || a.line - b.line);
  useStore.getState().setProblems(problems);
}

let started = false;
export function startModelSync() {
  if (started) return;
  started = true;
  let lastEntries = useStore.getState().entries;
  let lastWorkspace = useStore.getState().workspace;
  sync();
  void preloadWorkspaceModels(++preloadSeq);
  useStore.subscribe((s) => {
    const wsChanged = s.workspace !== lastWorkspace;
    if (s.entries !== lastEntries) {
      lastEntries = s.entries;
      sync();
    }
    if (wsChanged) {
      lastWorkspace = s.workspace;
      void preloadWorkspaceModels(++preloadSeq);
    }
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  monaco.editor.onDidChangeMarkers(() => {
    clearTimeout(timer);
    timer = setTimeout(collectProblems, 120);
  });
}
