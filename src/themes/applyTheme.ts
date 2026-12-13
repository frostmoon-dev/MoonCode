import { monaco } from '../monaco/setup';
import { getTheme, type ThemePreset } from './presets';
import { FONT_CHOICES, type FlairSettings } from '../store/flairSlice';

function hexAlpha(opacity: number) {
  return Math.round(Math.min(1, Math.max(0, opacity)) * 255)
    .toString(16)
    .padStart(2, '0');
}

/** Monaco theme data for a preset, made translucent when glass mode is on. */
function monacoThemeFor(theme: ThemePreset, flair: FlairSettings) {
  if (!flair.glass) return theme.monaco;
  const bg = theme.monaco.colors['editor.background'].slice(0, 7);
  const a = hexAlpha(Math.min(1, flair.panelOpacity + 0.08));
  return {
    ...theme.monaco,
    colors: {
      ...theme.monaco.colors,
      'editor.background': bg + a,
      'minimap.background': bg + a,
      'editorGutter.background': bg + '00',
      'editorStickyScroll.background': bg + 'ee',
    },
  };
}

/**
 * Applies the editor (Monaco) theme and editor font.
 *
 * Interface colours no longer come from here: they are the design tokens in
 * src/index.css, switched by data-theme / data-palette on <html>.
 */
export function applyTheme(flair: FlairSettings) {
  const theme = getTheme(flair.themeId);
  document.documentElement.style.setProperty('--mc-font-mono', FONT_CHOICES.find((f) => f.id === flair.fontId)?.stack ?? FONT_CHOICES[0].stack);
  monaco.editor.defineTheme(theme.monacoThemeName, monacoThemeFor(theme, flair));
  monaco.editor.setTheme(theme.monacoThemeName);
  return theme;
}
