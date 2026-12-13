import { create } from 'zustand';

/**
 * Light / dark mode (docs/design-system.md, rule 3).
 * The choice lives in localStorage under "theme" ("light" or "dark"); with no
 * saved choice the app follows the system setting. The inline script in
 * index.html applies it before first paint; this module keeps it in sync.
 */
export type ThemePref = 'system' | 'light' | 'dark';
export type ThemeMode = 'light' | 'dark';

const KEY = 'theme';
const media = matchMedia('(prefers-color-scheme: dark)');

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system'; // Private mode can block storage: fall back to the system setting.
  }
}

function resolve(pref: ThemePref): ThemeMode {
  return pref === 'system' ? (media.matches ? 'dark' : 'light') : pref;
}

interface ModeState {
  pref: ThemePref;
  mode: ThemeMode;
}

export const useThemeMode = create<ModeState>(() => {
  const pref = readPref();
  return { pref, mode: resolve(pref) };
});

function apply(pref: ThemePref) {
  const mode = resolve(pref);
  document.documentElement.dataset.theme = mode;
  useThemeMode.setState({ pref, mode });
}

export function setThemePref(pref: ThemePref) {
  try {
    if (pref === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch {
    // Storage blocked: the choice still applies for this visit.
  }
  apply(pref);
}

/** Sun/moon toggle: switch to the opposite of what is showing and remember it. */
export function toggleThemeMode() {
  setThemePref(useThemeMode.getState().mode === 'dark' ? 'light' : 'dark');
}

media.addEventListener('change', () => {
  if (useThemeMode.getState().pref === 'system') apply('system');
});
