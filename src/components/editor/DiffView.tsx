import { DiffEditor, type DiffOnMount } from '@monaco-editor/react';
import { Columns2, Rows2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { uid } from '../../lib/id';
import { useStore } from '../../store';
import { useTheme } from '../../hooks';
import { uriFor } from '../../monaco/models';
import { languageForPath } from '../../monaco/languages';
import { useEditorOptions } from './CodeEditor';
import { IconButton } from '../ui/IconButton';

/** Side-by-side (or inline) diff: last commit baseline ↔ the live editor buffer. */
export function DiffView({ path }: { path: string }) {
  const theme = useTheme();
  const options = useEditorOptions();
  const baseline = useStore((s) => s.baseline[path] ?? '');
  const [sideBySide, setSideBySide] = useState(true);
  const modifiedPath = useMemo(() => uriFor(path).toString(), [path]);
  // A fresh baseline model per mount, disposed only after the diff widget
  // itself is gone: disposing it first makes Monaco throw "TextModel got
  // disposed before DiffEditorWidget model got reset".
  const originalPath = useMemo(() => `inmemory://baseline/${uid('diff')}/${path}`, [path]);
  const language = languageForPath(path);

  const onMount: DiffOnMount = (diff) => {
    const original = diff.getModel()?.original;
    diff.onDidDispose(() => setTimeout(() => original?.dispose(), 0));
    const modified = diff.getModifiedEditor();
    modified.onDidChangeModelContent(() => {
      const model = modified.getModel();
      if (model) useStore.getState().setContent(path, model.getValue());
    });
  };

  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="flex h-7 shrink-0 items-center justify-between border-b border-line bg-surface-2/60 px-3 text-[11.5px] text-muted">
        <span>
          <span className="text-danger">− Last commit</span> <span className="mx-1">↔</span> <span className="text-success">+ Working tree (editable)</span>
        </span>
        <IconButton label={sideBySide ? 'Inline view' : 'Side-by-side view'} onClick={() => setSideBySide(!sideBySide)}>
          {sideBySide ? <Rows2 className="h-3.5 w-3.5" /> : <Columns2 className="h-3.5 w-3.5" />}
        </IconButton>
      </div>
      <div className="relative min-h-0 flex-1">
        <DiffEditor
          original={baseline}
          modified={useStore.getState().entries[path]?.content ?? ''}
          language={language}
          originalModelPath={originalPath}
          keepCurrentOriginalModel
          modifiedModelPath={modifiedPath}
          keepCurrentModifiedModel
          theme={theme.monacoThemeName}
          onMount={onMount}
          options={{ ...options, renderSideBySide: sideBySide, originalEditable: false, readOnly: false, minimap: { enabled: false }, stickyScroll: { enabled: false } }}
        />
      </div>
    </div>
  );
}
