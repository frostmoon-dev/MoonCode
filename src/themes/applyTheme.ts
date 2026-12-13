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

/** Writes the preset + flair settings to CSS variables and Monaco in one pass. */
export function applyTheme(flair: FlairSettings) {
  const theme = getTheme(flair.themeId);
  const root = document.documentElement;
  for (const [key, value] of Object.entries(theme.ui)) root.style.setProperty(`--mc-${key}`, value);
  root.style.setProperty('--mc-panel-opacity', String(flair.glass ? flair.panelOpacity : 1));
  root.style.setProperty('--mc-blur', `${flair.glass ? flair.blur : 0}px`);
  root.style.setProperty('--mc-glow-strength', String(flair.glow ? flair.glowStrength : 0));
  root.style.setProperty('--mc-font-mono', FONT_CHOICES.find((f) => f.id === flair.fontId)?.stack ?? FONT_CHOICES[0].stack);
  root.style.setProperty('--mc-anim-speed', String(flair.animSpeed));
  root.style.colorScheme = theme.dark ? 'dark' : 'light';
  root.dataset.theme = theme.id;
  root.dataset.glass = String(flair.glass);

  monaco.editor.defineTheme(theme.monacoThemeName, monacoThemeFor(theme, flair));
  monaco.editor.setTheme(theme.monacoThemeName);
  return theme;
}
