import type { StateCreator } from 'zustand';
import type { AppState } from './index';
import type { MarketplaceExtension } from '../extensions/openVsx';
import {
  fetchAndUnpackExtension,
  loadInstalledExtensions,
  saveInstalledExtensions,
  syncExtensionsToMonaco,
  type InstalledExtension,
} from '../extensions/runtime';

export interface ExtensionsSlice {
  installedExtensions: InstalledExtension[];
  extensionsLoaded: boolean;
  installingIds: Record<string, boolean>;
  /** Active installed Open VSX color theme id, or null for MoonCode's default palette. */
  activeEditorThemeId: string | null;

  loadExtensions: () => Promise<void>;
  installExtension: (ext: MarketplaceExtension) => Promise<void>;
  uninstallExtension: (id: string) => Promise<void>;
  toggleExtension: (id: string, enabled: boolean) => Promise<void>;
  setActiveEditorTheme: (themeId: string | null) => void;
}

export const createExtensionsSlice: StateCreator<AppState, [], [], ExtensionsSlice> = (set, get) => ({
  installedExtensions: [],
  extensionsLoaded: false,
  installingIds: {},
  activeEditorThemeId: null,

  async loadExtensions() {
    const list = await loadInstalledExtensions();
    set({ installedExtensions: list, extensionsLoaded: true });
    syncExtensionsToMonaco(list, get().activeEditorThemeId);
  },

  async installExtension(ext) {
    if (get().installingIds[ext.id]) return;
    set((s) => ({ installingIds: { ...s.installingIds, [ext.id]: true } }));
    try {
      const unpacked = await fetchAndUnpackExtension(ext);
      const next = [unpacked, ...get().installedExtensions.filter((x) => x.id !== unpacked.id)];
      await saveInstalledExtensions(next);
      // If this extension contributes themes and none is active yet, keep user in control; notify clearly.
      const nextThemeId = get().activeEditorThemeId;
      set({ installedExtensions: next });
      syncExtensionsToMonaco(next, nextThemeId);

      const parts: string[] = [];
      if (unpacked.themes.length) parts.push(`${unpacked.themes.length} theme${unpacked.themes.length === 1 ? '' : 's'}`);
      const snippetCount = unpacked.snippets.reduce((n, s) => n + s.items.length, 0);
      if (snippetCount) parts.push(`${snippetCount} snippet${snippetCount === 1 ? '' : 's'}`);
      if (unpacked.languages.length) parts.push(`${unpacked.languages.length} language${unpacked.languages.length === 1 ? '' : 's'}`);

      const detail = parts.length
        ? `Loaded ${parts.join(', ')}.`
        : unpacked.hasCodeEntry
          ? 'Installed metadata. Note: runtime JS scripts require the full VS Code Extension Host.'
          : 'Installed to this browser.';
      get().log('info', `Installed extension ${unpacked.id}@${unpacked.version} (${detail})`);
      get().toast('success', `Installed ${unpacked.displayName}`, detail);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Installation failed.';
      get().toast('error', `Could not install ${ext.displayName}`, msg);
    } finally {
      set((s) => {
        const copy = { ...s.installingIds };
        delete copy[ext.id];
        return { installingIds: copy };
      });
    }
  },

  async uninstallExtension(id) {
    const target = get().installedExtensions.find((x) => x.id === id);
    if (!target) return;
    const next = get().installedExtensions.filter((x) => x.id !== id);
    await saveInstalledExtensions(next);
    const activeThemeStillValid = target.themes.some((t) => t.id === get().activeEditorThemeId) ? null : get().activeEditorThemeId;
    set({ installedExtensions: next, activeEditorThemeId: activeThemeStillValid });
    syncExtensionsToMonaco(next, activeThemeStillValid);
    get().toast('info', `Removed ${target.displayName}`);
  },

  async toggleExtension(id, enabled) {
    const next = get().installedExtensions.map((x) => (x.id === id ? { ...x, enabled } : x));
    await saveInstalledExtensions(next);
    set({ installedExtensions: next });
    syncExtensionsToMonaco(next, get().activeEditorThemeId);
  },

  setActiveEditorTheme(themeId) {
    set({ activeEditorThemeId: themeId });
    syncExtensionsToMonaco(get().installedExtensions, themeId);
  },
});
