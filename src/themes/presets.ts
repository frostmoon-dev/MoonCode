import type { editor } from 'monaco-editor';
import type { ITheme } from '@xterm/xterm';

/** Workbench colors; each maps to a --mc-* CSS variable. */
export interface UiColors {
  canvas: string;
  surface: string;
  'surface-2': string;
  elevated: string;
  line: string;
  fg: string;
  muted: string;
  accent: string;
  'accent-fg': string;
  hover: string;
  selection: string;
  danger: string;
  warning: string;
  success: string;
  status: string;
  'status-fg': string;
  'glow-1': string;
  'glow-2': string;
}

/** Syntax palette; expanded into Monaco token rules and an xterm theme. */
interface SyntaxPalette {
  bg: string;
  fg: string;
  comment: string;
  keyword: string;
  string: string;
  number: string;
  type: string;
  func: string;
  variable: string;
  constant: string;
  operator: string;
  tag: string;
  attr: string;
  regexp: string;
  lineHighlight: string;
  selection: string;
  cursor: string;
  gutter: string;
  bracket: [string, string, string];
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  dark: boolean;
  ui: UiColors;
  monacoThemeName: string;
  monaco: editor.IStandaloneThemeData;
  terminal: ITheme;
  /** Suggested Flair defaults that make the preset look its best. */
  flair?: { glass?: boolean; blur?: number; panelOpacity?: number; glow?: boolean; glowStrength?: number };
}

const strip = (c: string) => c.replace('#', '');

function buildMonaco(dark: boolean, p: SyntaxPalette, ui: UiColors): editor.IStandaloneThemeData {
  const r = (token: string, color: string, fontStyle?: string) => ({ token, foreground: strip(color), fontStyle });
  return {
    base: dark ? 'vs-dark' : 'vs',
    inherit: true,
    rules: [
      r('', p.fg),
      r('comment', p.comment, 'italic'),
      r('keyword', p.keyword),
      r('keyword.flow', p.keyword),
      r('storage', p.keyword),
      r('string', p.string),
      r('string.escape', p.constant),
      r('number', p.number),
      r('constant', p.constant),
      r('regexp', p.regexp),
      r('type', p.type),
      r('type.identifier', p.type),
      r('identifier', p.variable),
      r('identifier.function', p.func),
      r('delimiter', p.operator),
      r('operator', p.operator),
      r('tag', p.tag),
      r('metatag', p.tag),
      r('attribute.name', p.attr),
      r('attribute.value', p.string),
      r('key', p.attr),
      r('string.key.json', p.attr),
      r('string.value.json', p.string),
      r('variable', p.variable),
      r('variable.predefined', p.constant),
      r('markup.heading', p.keyword, 'bold'),
      r('emphasis', p.fg, 'italic'),
      r('strong', p.fg, 'bold'),
    ],
    colors: {
      'editor.background': p.bg,
      'editor.foreground': p.fg,
      'editor.lineHighlightBackground': p.lineHighlight,
      'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': p.selection,
      'editor.inactiveSelectionBackground': p.lineHighlight,
      'editorCursor.foreground': p.cursor,
      'editorLineNumber.foreground': p.gutter,
      'editorLineNumber.activeForeground': p.fg,
      'editorIndentGuide.background1': ui.line,
      'editorIndentGuide.activeBackground1': p.gutter,
      'editorWhitespace.foreground': ui.line,
      'editorBracketHighlight.foreground1': p.bracket[0],
      'editorBracketHighlight.foreground2': p.bracket[1],
      'editorBracketHighlight.foreground3': p.bracket[2],
      'editorWidget.background': ui.elevated,
      'editorWidget.border': ui.line,
      'editorSuggestWidget.background': ui.elevated,
      'editorSuggestWidget.border': ui.line,
      'editorSuggestWidget.selectedBackground': ui.selection,
      'editorHoverWidget.background': ui.elevated,
      'editorHoverWidget.border': ui.line,
      'minimap.background': p.bg,
      'scrollbarSlider.background': ui.muted + '33',
      'scrollbarSlider.hoverBackground': ui.muted + '55',
      'diffEditor.insertedTextBackground': ui.success + '26',
      'diffEditor.removedTextBackground': ui.danger + '26',
      'diffEditor.insertedLineBackground': ui.success + '14',
      'diffEditor.removedLineBackground': ui.danger + '14',
      focusBorder: '#00000000',
    },
  };
}

function buildTerminal(p: SyntaxPalette, ui: UiColors): ITheme {
  return {
    background: '#00000000',
    foreground: p.fg,
    cursor: p.cursor,
    cursorAccent: p.bg,
    selectionBackground: p.selection,
    black: p.gutter,
    red: ui.danger,
    green: ui.success,
    yellow: ui.warning,
    blue: p.func,
    magenta: p.keyword,
    cyan: p.type,
    white: p.fg,
    brightBlack: ui.muted,
    brightRed: ui.danger,
    brightGreen: ui.success,
    brightYellow: ui.warning,
    brightBlue: p.func,
    brightMagenta: p.keyword,
    brightCyan: p.type,
    brightWhite: '#ffffff',
  };
}

function preset(
  meta: Omit<ThemePreset, 'monaco' | 'terminal' | 'monacoThemeName'>,
  syntax: SyntaxPalette,
): ThemePreset {
  return {
    ...meta,
    monacoThemeName: `mooncode-${meta.id}`,
    monaco: buildMonaco(meta.dark, syntax, meta.ui),
    terminal: buildTerminal(syntax, meta.ui),
  };
}

export const THEMES: ThemePreset[] = [
  preset(
    {
      id: 'moon-dark',
      name: 'Moon Dark',
      description: 'Calm, cool default.',
      dark: true,
      ui: {
        canvas: '#0d1017',
        surface: '#121620',
        'surface-2': '#171c28',
        elevated: '#1c2230',
        line: '#232a3a',
        fg: '#d7dce8',
        muted: '#7d8699',
        accent: '#8ab4ff',
        'accent-fg': '#0d1017',
        hover: '#ffffff0f',
        selection: '#8ab4ff26',
        danger: '#ff6b81',
        warning: '#ffcb6b',
        success: '#7fdc9a',
        status: '#1a2133',
        'status-fg': '#b8c2d9',
        'glow-1': '#5b7cff',
        'glow-2': '#b86bff',
      },
      flair: { glass: false, glow: true, glowStrength: 0.3 },
    },
    {
      bg: '#0f131c',
      fg: '#d7dce8',
      comment: '#5f6b82',
      keyword: '#c49bff',
      string: '#9fe0a8',
      number: '#ffb86c',
      type: '#7fd6e8',
      func: '#8ab4ff',
      variable: '#d7dce8',
      constant: '#ff9e8a',
      operator: '#9aa6bf',
      tag: '#ff8fa8',
      attr: '#ffcb6b',
      regexp: '#ff9e8a',
      lineHighlight: '#ffffff08',
      selection: '#8ab4ff33',
      cursor: '#8ab4ff',
      gutter: '#3c465c',
      bracket: ['#ffd479', '#c49bff', '#7fd6e8'],
    },
  ),
  preset(
    {
      id: 'cyberpunk-neon',
      name: 'Cyberpunk Neon',
      description: 'Hot pink and electric cyan on deep violet.',
      dark: true,
      ui: {
        canvas: '#0a0612',
        surface: '#120a20',
        'surface-2': '#190e2c',
        elevated: '#1f1236',
        line: '#2f1b4f',
        fg: '#f2e9ff',
        muted: '#9a84c4',
        accent: '#ff2bd6',
        'accent-fg': '#0a0612',
        hover: '#ff2bd614',
        selection: '#00f0ff2e',
        danger: '#ff3864',
        warning: '#fff45c',
        success: '#2bff88',
        status: '#ff2bd6',
        'status-fg': '#0a0612',
        'glow-1': '#ff2bd6',
        'glow-2': '#00f0ff',
      },
      flair: { glass: true, blur: 14, panelOpacity: 0.78, glow: true, glowStrength: 0.6 },
    },
    {
      bg: '#0d0818',
      fg: '#f2e9ff',
      comment: '#6c5a95',
      keyword: '#ff2bd6',
      string: '#2bff88',
      number: '#fff45c',
      type: '#00f0ff',
      func: '#7df9ff',
      variable: '#f2e9ff',
      constant: '#ff9d3c',
      operator: '#ff7ae6',
      tag: '#ff2bd6',
      attr: '#00f0ff',
      regexp: '#fff45c',
      lineHighlight: '#ff2bd610',
      selection: '#00f0ff38',
      cursor: '#00f0ff',
      gutter: '#4a3474',
      bracket: ['#ff2bd6', '#00f0ff', '#fff45c'],
    },
  ),
  preset(
    {
      id: 'glass-midnight',
      name: 'Glassmorphic Midnight',
      description: 'Frosted navy panels over a soft aurora.',
      dark: true,
      ui: {
        canvas: '#070b1a',
        surface: '#0f1630',
        'surface-2': '#141d3d',
        elevated: '#18234a',
        line: '#ffffff14',
        fg: '#e4eaff',
        muted: '#8b97c2',
        accent: '#6ee7ff',
        'accent-fg': '#070b1a',
        hover: '#ffffff12',
        selection: '#6ee7ff26',
        danger: '#ff7a9a',
        warning: '#ffd38a',
        success: '#7cf5c4',
        status: '#0f1630',
        'status-fg': '#c3cdf2',
        'glow-1': '#3b6cff',
        'glow-2': '#22d3ee',
      },
      flair: { glass: true, blur: 22, panelOpacity: 0.55, glow: true, glowStrength: 0.7 },
    },
    {
      bg: '#0b1126',
      fg: '#e4eaff',
      comment: '#5d6a99',
      keyword: '#a78bfa',
      string: '#7cf5c4',
      number: '#ffd38a',
      type: '#6ee7ff',
      func: '#93b4ff',
      variable: '#e4eaff',
      constant: '#ffa8c5',
      operator: '#a5b1d8',
      tag: '#ff9ac1',
      attr: '#ffd38a',
      regexp: '#ffa8c5',
      lineHighlight: '#ffffff08',
      selection: '#6ee7ff30',
      cursor: '#6ee7ff',
      gutter: '#36416b',
      bracket: ['#ffd38a', '#a78bfa', '#6ee7ff'],
    },
  ),
  preset(
    {
      id: 'warm-paper',
      name: 'Warm Paper',
      description: 'Light, low-glare, like ink on cream paper.',
      dark: false,
      ui: {
        canvas: '#f4efe4',
        surface: '#ede6d6',
        'surface-2': '#e6dec9',
        elevated: '#fbf7ee',
        line: '#d8cdb4',
        fg: '#3b3226',
        muted: '#8a7c64',
        accent: '#b5562b',
        'accent-fg': '#fbf7ee',
        hover: '#3b32260d',
        selection: '#b5562b22',
        danger: '#c0392b',
        warning: '#b7791f',
        success: '#3f7d3a',
        status: '#e2d8c0',
        'status-fg': '#5a4d39',
        'glow-1': '#f2b880',
        'glow-2': '#e7c9a0',
      },
      flair: { glass: false, glow: true, glowStrength: 0.25 },
    },
    {
      bg: '#f8f3e8',
      fg: '#3b3226',
      comment: '#a39479',
      keyword: '#a3361f',
      string: '#4f7a28',
      number: '#9c5d00',
      type: '#1f6f8b',
      func: '#7a3e9d',
      variable: '#3b3226',
      constant: '#b5562b',
      operator: '#6b5d47',
      tag: '#a3361f',
      attr: '#9c5d00',
      regexp: '#b5562b',
      lineHighlight: '#3b32260a',
      selection: '#b5562b2e',
      cursor: '#b5562b',
      gutter: '#c4b597',
      bracket: ['#9c5d00', '#7a3e9d', '#1f6f8b'],
    },
  ),
  preset(
    {
      id: 'hc-obsidian',
      name: 'High-Contrast Obsidian',
      description: 'Pure black, bright edges, maximum legibility.',
      dark: true,
      ui: {
        canvas: '#000000',
        surface: '#050505',
        'surface-2': '#0a0a0a',
        elevated: '#111111',
        line: '#6b6b6b',
        fg: '#ffffff',
        muted: '#c8c8c8',
        accent: '#ffd400',
        'accent-fg': '#000000',
        hover: '#ffffff1f',
        selection: '#ffd40040',
        danger: '#ff4d4d',
        warning: '#ffd400',
        success: '#3dff6e',
        status: '#000000',
        'status-fg': '#ffffff',
        'glow-1': '#ffd400',
        'glow-2': '#ffffff',
      },
      flair: { glass: false, glow: false },
    },
    {
      bg: '#000000',
      fg: '#ffffff',
      comment: '#9ee09e',
      keyword: '#58b7ff',
      string: '#ffb37a',
      number: '#c6ff8f',
      type: '#4ef2d2',
      func: '#fff176',
      variable: '#ffffff',
      constant: '#ff9cf0',
      operator: '#ffffff',
      tag: '#58b7ff',
      attr: '#ffd400',
      regexp: '#ff9cf0',
      lineHighlight: '#ffffff12',
      selection: '#ffd40055',
      cursor: '#ffd400',
      gutter: '#a0a0a0',
      bracket: ['#ffd400', '#ff9cf0', '#58b7ff'],
    },
  ),
];

export const DEFAULT_THEME_ID = 'moon-dark';

export function getTheme(id: string): ThemePreset {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
