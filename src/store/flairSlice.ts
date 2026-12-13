import type { StateCreator } from 'zustand';
import type { AppState } from './index';
import { DEFAULT_THEME_ID, getTheme } from '../themes/presets';

export const FONT_CHOICES = [
  { id: 'courier', label: 'Courier Prime', stack: "'Courier Prime', ui-monospace, 'SF Mono', Consolas, monospace" },
  { id: 'jetbrains', label: 'JetBrains Mono', stack: "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace" },
  { id: 'fira', label: 'Fira Code', stack: "'Fira Code', ui-monospace, monospace" },
  { id: 'cascadia', label: 'Cascadia Code', stack: "'Cascadia Code', 'Cascadia Mono', ui-monospace, monospace" },
  { id: 'sfmono', label: 'SF Mono / Menlo', stack: "'SF Mono', Menlo, Monaco, ui-monospace, monospace" },
  { id: 'consolas', label: 'Consolas', stack: "Consolas, 'Courier New', ui-monospace, monospace" },
  { id: 'system', label: 'System monospace', stack: 'ui-monospace, monospace' },
] as const;

export type FontId = (typeof FONT_CHOICES)[number]['id'];

export interface FlairSettings {
  themeId: string;
  glass: boolean;
  blur: number;
  panelOpacity: number;
  glow: boolean;
  glowStrength: number;
  fontId: FontId;
  fontSize: number;
  ligatures: boolean;
  smoothCaret: boolean;
  caretTrail: boolean;
  animSpeed: number;
  // Editor preferences (shown in the Extensions view)
  minimap: boolean;
  wordWrap: boolean;
  bracketColors: boolean;
  formatOnSave: boolean;
  stickyScroll: boolean;
}

export const DEFAULT_FLAIR: FlairSettings = {
  themeId: DEFAULT_THEME_ID,
  glass: false,
  blur: 16,
  panelOpacity: 0.7,
  glow: true,
  glowStrength: 0.3,
  fontId: 'courier',
  fontSize: 13,
  ligatures: true,
  smoothCaret: true,
  caretTrail: false,
  animSpeed: 1,
  minimap: true,
  wordWrap: false,
  bracketColors: true,
  formatOnSave: false,
  stickyScroll: true,
};

export interface FlairSlice {
  flair: FlairSettings;
  setFlair: (patch: Partial<FlairSettings>) => void;
  /** Switches theme and adopts the preset's suggested glass/glow look. */
  applyThemePreset: (id: string) => void;
  resetFlair: () => void;
}

export const createFlairSlice: StateCreator<AppState, [], [], FlairSlice> = (set) => ({
  flair: DEFAULT_FLAIR,
  setFlair(patch) {
    set((s) => ({ flair: { ...s.flair, ...patch } }));
  },
  applyThemePreset(id) {
    const t = getTheme(id);
    set((s) => ({ flair: { ...s.flair, ...t.flair, themeId: t.id } }));
  },
  resetFlair() {
    set({ flair: DEFAULT_FLAIR });
  },
});
