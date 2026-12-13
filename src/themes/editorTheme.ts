import type { editor } from 'monaco-editor';
import type { ITheme } from '@xterm/xterm';
import { create } from 'zustand';
import { monaco } from '../monaco/setup';
import { ensureContrast, readToken, rotateHue, toHex, type Rgba, type Target } from './color';

/**
 * Editor and terminal colours, derived from the Nightshade tokens
 * (docs/foundations.md 3.7): keywords use the accent, strings the gold spark,
 * and the other syntax roles are hue shifts of those two. Every colour is
 * checked against the background it sits on and darkened or lightened until
 * it passes. Rebuilt whenever <html data-theme> changes.
 */
export const MONACO_THEME = 'nightshade';

const INK: Target = { ratio: 7, lc: 85 };
const SPARK: Target = { ratio: 4.5, lc: 70 };
const TEXT: Target = { ratio: 4.5, lc: 63 };
const ANSI: Target = { ratio: 4.5, lc: 60 };

const hex = (c: Rgba) => toHex(c);
const bare = (c: Rgba) => toHex({ ...c, a: 1 }).slice(1);
const alpha = (c: Rgba, a: number) => toHex({ ...c, a });

function build(): { monaco: editor.IStandaloneThemeData; terminal: ITheme } {
  const dark = document.documentElement.dataset.theme === 'dark';
  const t = readToken;
  const surface = t('--surface');
  const accent = t('--accent');
  const spark = t('--spark');
  const muted = t('--muted');
  const fix = (c: Rgba, target = TEXT, bg = surface) => ensureContrast(c, bg, target);

  const syntax = {
    plain: fix(t('--ink'), INK),
    keyword: fix(accent),
    string: fix(spark, SPARK),
    number: fix(rotateHue(accent, 120)),
    func: fix(rotateHue(spark, 120)),
    type: fix(rotateHue(accent, 240)),
    comment: fix(muted),
    punct: fix(t('--narration')),
  };
  const r = (token: string, c: Rgba, fontStyle?: string) => ({ token, foreground: bare(c), fontStyle });
  const line = t('--line');
  const danger = t('--danger');
  const ok = t('--ok');

  const monacoTheme: editor.IStandaloneThemeData = {
    base: dark ? 'vs-dark' : 'vs',
    inherit: true,
    rules: [
      r('', syntax.plain),
      r('comment', syntax.comment, 'italic'),
      r('keyword', syntax.keyword),
      r('keyword.flow', syntax.keyword),
      r('storage', syntax.keyword),
      r('string', syntax.string),
      r('string.escape', syntax.number),
      r('number', syntax.number),
      r('constant', syntax.number),
      r('regexp', syntax.number),
      r('type', syntax.type),
      r('type.identifier', syntax.type),
      r('identifier', syntax.plain),
      r('identifier.function', syntax.func),
      r('delimiter', syntax.punct),
      r('operator', syntax.punct),
      r('tag', syntax.keyword),
      r('metatag', syntax.keyword),
      r('attribute.name', syntax.func),
      r('attribute.value', syntax.string),
      r('key', syntax.func),
      r('string.key.json', syntax.func),
      r('string.value.json', syntax.string),
      r('variable', syntax.plain),
      r('variable.predefined', syntax.number),
      r('markup.heading', syntax.keyword),
      r('emphasis', syntax.plain, 'italic'),
    ],
    colors: {
      'editor.background': hex(surface),
      'editor.foreground': hex(syntax.plain),
      'editor.lineHighlightBackground': hex(t('--current-line')),
      'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': hex(t('--selection')),
      'editor.inactiveSelectionBackground': hex(t('--current-line')),
      // Other uses of the word at the cursor: a light wash, not a block.
      'editor.wordHighlightBackground': alpha(t('--selection'), 0.45),
      'editor.wordHighlightStrongBackground': alpha(t('--selection'), 0.6),
      'editor.wordHighlightBorder': '#00000000',
      'editor.selectionHighlightBackground': alpha(t('--selection'), 0.45),
      'editor.findMatchBackground': hex(t('--spark-tint')),
      'editor.findMatchBorder': hex(spark),
      'editor.findMatchHighlightBackground': alpha(t('--spark-tint'), 0.85),
      'editorCursor.foreground': hex(accent),
      'editorLineNumber.foreground': hex(syntax.comment),
      'editorLineNumber.activeForeground': hex(syntax.plain),
      'editorGutter.background': hex(surface),
      'editorIndentGuide.background1': hex(line),
      'editorIndentGuide.activeBackground1': hex(t('--line-strong')),
      'editorWhitespace.foreground': hex(line),
      'editorBracketHighlight.foreground1': hex(syntax.string),
      'editorBracketHighlight.foreground2': hex(syntax.keyword),
      'editorBracketHighlight.foreground3': hex(syntax.type),
      'editorBracketMatch.border': hex(accent),
      'editorBracketMatch.background': '#00000000',
      'editorError.foreground': hex(danger),
      'editorWarning.foreground': hex(spark),
      'editorInfo.foreground': hex(accent),
      'editorLink.activeForeground': hex(accent),
      'editorStickyScroll.background': hex(surface),
      'editorWidget.background': hex(t('--raised')),
      'editorWidget.border': hex(line),
      'editorSuggestWidget.background': hex(t('--raised')),
      'editorSuggestWidget.border': hex(line),
      'editorSuggestWidget.selectedBackground': hex(t('--accent-soft')),
      'editorSuggestWidget.highlightForeground': hex(syntax.keyword),
      'editorHoverWidget.background': hex(t('--raised')),
      'editorHoverWidget.border': hex(line),
      'minimap.background': hex(surface),
      'scrollbarSlider.background': alpha(muted, 0.2),
      'scrollbarSlider.hoverBackground': alpha(muted, 0.33),
      'scrollbarSlider.activeBackground': alpha(muted, 0.45),
      'diffEditor.insertedTextBackground': alpha(ok, 0.2),
      'diffEditor.removedTextBackground': alpha(danger, 0.2),
      'diffEditor.insertedLineBackground': alpha(ok, 0.1),
      'diffEditor.removedLineBackground': alpha(danger, 0.1),
      focusBorder: hex(accent),
    },
  };

  const termBg = t('--nm-concave');
  const ansi = (c: Rgba) => hex(ensureContrast(c, termBg, ANSI));
  const ink = t('--ink');
  const terminal: ITheme = {
    background: hex(termBg),
    foreground: hex(ensureContrast(ink, termBg, INK)),
    cursor: hex(accent),
    cursorAccent: hex(termBg),
    selectionBackground: hex(t('--selection')),
    black: ansi(dark ? muted : ink),
    red: ansi(danger),
    green: ansi(ok),
    yellow: ansi(spark),
    blue: ansi(rotateHue(accent, 240)),
    magenta: ansi(accent),
    cyan: ansi(rotateHue(spark, 120)),
    white: ansi(dark ? ink : muted),
    brightBlack: ansi(muted),
    brightRed: ansi(danger),
    brightGreen: ansi(ok),
    brightYellow: ansi(spark),
    brightBlue: ansi(rotateHue(accent, 240)),
    brightMagenta: ansi(accent),
    brightCyan: ansi(rotateHue(spark, 120)),
    brightWhite: ansi(dark ? ink : t('--narration')),
  };

  return { monaco: monacoTheme, terminal };
}

/** The current terminal theme, for xterm instances to follow. */
export const useTerminalTheme = create<{ theme: ITheme }>(() => ({ theme: {} }));

let externalTheme: {
  base: 'vs' | 'vs-dark' | 'hc-black' | 'hc-light';
  colors: Record<string, string>;
  rules: editor.ITokenThemeRule[];
  swatches: { bg: string; fg: string; accent: string };
} | null = null;

function apply() {
  const built = build();
  if (externalTheme) {
    const extMonaco: editor.IStandaloneThemeData = {
      base: externalTheme.base,
      inherit: true,
      rules: externalTheme.rules,
      colors: {
        ...built.monaco.colors,
        ...externalTheme.colors,
      },
    };
    const extTerminal: ITheme = {
      ...built.terminal,
      background: externalTheme.colors['terminal.background'] ?? externalTheme.swatches.bg,
      foreground: externalTheme.colors['terminal.foreground'] ?? externalTheme.swatches.fg,
      cursor: externalTheme.colors['terminalCursor.foreground'] ?? externalTheme.swatches.accent,
    };
    monaco.editor.defineTheme(MONACO_THEME, extMonaco);
    monaco.editor.setTheme(MONACO_THEME);
    useTerminalTheme.setState({ theme: extTerminal });
    return;
  }
  monaco.editor.defineTheme(MONACO_THEME, built.monaco);
  monaco.editor.setTheme(MONACO_THEME);
  useTerminalTheme.setState({ theme: built.terminal });
}

/** Activates a converted Open VSX color theme, or passes null to return to MoonCode's default palette. */
export function setExternalEditorTheme(next: typeof externalTheme) {
  externalTheme = next;
  apply();
}

/** Builds the theme now and again on every light/dark switch. */
export function startEditorTheme() {
  apply();
  new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}
