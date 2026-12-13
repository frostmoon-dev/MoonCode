import Editor, { type OnMount } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../store';
import { useTheme } from '../../hooks';
import { uriFor } from '../../monaco/models';
import { languageForPath } from '../../monaco/languages';
import { registerEditor } from '../../monaco/editorRegistry';
import { FONT_CHOICES } from '../../store/flairSlice';
import { CaretTrail } from './CaretTrail';

/** Monaco options derived from Flair / editor preferences. */
export function useEditorOptions(): editor.IStandaloneEditorConstructionOptions {
  const f = useStore((s) => s.flair);
  return useMemo(
    () => ({
      fontFamily: FONT_CHOICES.find((x) => x.id === f.fontId)?.stack,
      fontSize: f.fontSize,
      lineHeight: Math.round(f.fontSize * 1.6),
      fontLigatures: f.ligatures,
      minimap: { enabled: f.minimap, renderCharacters: false, scale: 1 },
      wordWrap: f.wordWrap ? 'on' : 'off',
      bracketPairColorization: { enabled: f.bracketColors, independentColorPoolPerBracketType: true },
      guides: { bracketPairs: f.bracketColors ? 'active' : false, indentation: true },
      stickyScroll: { enabled: f.stickyScroll },
      cursorSmoothCaretAnimation: f.smoothCaret ? 'on' : 'off',
      cursorBlinking: f.smoothCaret ? 'smooth' : 'blink',
      smoothScrolling: f.animSpeed > 0,
      cursorWidth: 2,
      tabSize: 2,
      automaticLayout: true,
      scrollBeyondLastLine: false,
      padding: { top: 10 },
      renderLineHighlight: 'all',
      fixedOverflowWidgets: true,
      'semanticHighlighting.enabled': true,
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false },
    }),
    [f],
  );
}

export function CodeEditor({ groupId, path }: { groupId: string; path: string }) {
  const options = useEditorOptions();
  const theme = useTheme();
  const caretTrail = useStore((s) => s.flair.caretTrail);
  const revealRequest = useStore((s) => s.revealRequest);
  const [ed, setEd] = useState<editor.IStandaloneCodeEditor | null>(null);
  const pathRef = useRef(path);
  pathRef.current = path;
  const uri = useMemo(() => uriFor(path).toString(), [path]);

  const onMount: OnMount = (instance) => {
    setEd(instance);
    const st = useStore.getState;
    const report = () => {
      if (st().activeGroupId !== groupId) return;
      const pos = instance.getPosition();
      const sel = instance.getSelection();
      const model = instance.getModel();
      const selected = sel && model ? model.getValueInRange(sel).length : 0;
      if (pos) st().setCursor({ line: pos.lineNumber, col: pos.column, selected });
    };
    instance.onDidChangeCursorSelection(report);
    instance.onDidFocusEditorText(() => {
      st().focusGroup(groupId);
      report();
    });
    instance.onDidChangeModelContent(() => {
      const model = instance.getModel();
      if (model) st().setContent(pathRef.current, model.getValue());
    });
    if (st().activeGroupId === groupId) instance.focus();
  };

  useEffect(() => (ed ? registerEditor(groupId, ed) : undefined), [ed, groupId]);

  // Jump-to-line requests from Search, Problems and the terminal's `open` command.
  useEffect(() => {
    if (!ed || !revealRequest || revealRequest.path !== path) return;
    if (useStore.getState().activeGroupId !== groupId) return;
    const id = requestAnimationFrame(() => {
      const pos = { lineNumber: revealRequest.line, column: revealRequest.col };
      ed.setPosition(pos);
      ed.revealPositionInCenter(pos);
      ed.focus();
      useStore.setState({ revealRequest: null });
    });
    return () => cancelAnimationFrame(id);
  }, [ed, revealRequest, path, groupId]);

  return (
    <div className="absolute inset-0">
      <Editor
        path={uri}
        defaultLanguage={languageForPath(path)}
        defaultValue={useStore.getState().entries[path]?.content ?? ''}
        theme={theme.monacoThemeName}
        options={options}
        onMount={onMount}
        keepCurrentModel
        saveViewState
        loading={<div className="p-4 text-xs text-muted">Loading editor…</div>}
      />
      {caretTrail && ed && <CaretTrail editor={ed} />}
    </div>
  );
}
