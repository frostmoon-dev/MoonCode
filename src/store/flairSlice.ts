import type { StateCreator } from 'zustand';
import type { AppState } from './index';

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

/** Editor appearance and behaviour. Interface colours come from the design tokens. */
export interface FlairSettings {
  fontId: FontId;
  fontSize: number;
  ligatures: boolean;
  // Editor features (shown in the Extensions view)
  minimap: boolean;
  wordWrap: boolean;
  bracketColors: boolean;
  formatOnSave: boolean;
  stickyScroll: boolean;
}

export const DEFAULT_FLAIR: FlairSettings = {
  fontId: 'courier',
  fontSize: 13,
  ligatures: false,
  minimap: true,
  wordWrap: false,
  bracketColors: true,
  formatOnSave: false,
  stickyScroll: true,
};

/** Keeps only known settings, so fields from older versions do not linger. */
export function cleanFlair(saved: Partial<FlairSettings> | undefined): FlairSettings {
  const out = { ...DEFAULT_FLAIR };
  for (const k of Object.keys(DEFAULT_FLAIR) as (keyof FlairSettings)[]) {
    if (saved && typeof saved[k] === typeof DEFAULT_FLAIR[k]) (out as Record<string, unknown>)[k] = saved[k];
  }
  if (!FONT_CHOICES.some((f) => f.id === out.fontId)) out.fontId = DEFAULT_FLAIR.fontId;
  return out;
}

export interface FlairSlice {
  flair: FlairSettings;
  setFlair: (patch: Partial<FlairSettings>) => void;
  resetFlair: () => void;
}

export const createFlairSlice: StateCreator<AppState, [], [], FlairSlice> = (set) => ({
  flair: DEFAULT_FLAIR,
  setFlair(patch) {
    set((s) => ({ flair: { ...s.flair, ...patch } }));
  },
  resetFlair() {
    set({ flair: DEFAULT_FLAIR });
  },
});
