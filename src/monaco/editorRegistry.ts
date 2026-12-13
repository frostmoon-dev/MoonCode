import type { editor } from 'monaco-editor';
import { useStore } from '../store';

/** Live code editor instance per editor group, so commands can act on the focused one. */
const editors = new Map<string, editor.IStandaloneCodeEditor>();

export function registerEditor(groupId: string, ed: editor.IStandaloneCodeEditor) {
  editors.set(groupId, ed);
  return () => {
    if (editors.get(groupId) === ed) editors.delete(groupId);
  };
}

export function activeEditor(): editor.IStandaloneCodeEditor | undefined {
  return editors.get(useStore.getState().activeGroupId);
}

export async function runEditorAction(actionId: string): Promise<boolean> {
  const ed = activeEditor();
  const action = ed?.getAction(actionId);
  if (!action) return false;
  await action.run();
  return true;
}
