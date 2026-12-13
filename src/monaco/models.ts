/**
 * Keeps one Monaco model per loaded workspace file, in step with the store.
 * Models exist even for files that aren't open, so the TypeScript service can
 * resolve imports and report problems workspace-wide.
 */
import { monaco } from './setup';
import { useStore } from '../store';
import type { Problem } from '../store/types';
import { languageForPath } from './languages';

const ROOT = '/workspace/';

export const uriFor = (path: string) => monaco.Uri.file(ROOT + path);
export const pathFromUri = (uri: monaco.Uri): string | null =>
  uri.scheme === 'file' && uri.path.startsWith(ROOT) ? uri.path.slice(ROOT.length) : null;

export function getModel(path: string) {
  return monaco.editor.getModel(uriFor(path));
}

function sync() {
  const { entries } = useStore.getState();
  const live = new Set<string>();
  for (const node of Object.values(entries)) {
    if (node.kind !== 'file' || node.content === undefined) continue;
    live.add(node.path);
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
    if (path !== null && !live.has(path)) model.dispose();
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
  sync();
  useStore.subscribe((s) => {
    if (s.entries !== lastEntries) {
      lastEntries = s.entries;
      sync();
    }
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  monaco.editor.onDidChangeMarkers(() => {
    clearTimeout(timer);
    timer = setTimeout(collectProblems, 120);
  });
}
