import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { createFsSlice, type FsSlice } from './fsSlice';
import { createEditorSlice, type EditorSlice } from './editorSlice';
import { createLayoutSlice, type LayoutSlice } from './layoutSlice';
import { cleanFlair, createFlairSlice, type FlairSlice } from './flairSlice';
import { createNotifySlice, type NotifySlice } from './notifySlice';
import { createGitSlice, type GitSlice } from './gitSlice';
import { createExtensionsSlice, type ExtensionsSlice } from './extensionsSlice';

export type AppState = FsSlice & EditorSlice & LayoutSlice & FlairSlice & NotifySlice & GitSlice & ExtensionsSlice;

export const useStore = create<AppState>()(
  persist(
    (...a) => ({
      ...createFsSlice(...a),
      ...createEditorSlice(...a),
      ...createLayoutSlice(...a),
      ...createFlairSlice(...a),
      ...createNotifySlice(...a),
      ...createGitSlice(...a),
      ...createExtensionsSlice(...a),
    }),
    {
      name: 'mooncode:ui',
      version: 4,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Omit<Partial<AppState>, 'activeView'> & { activeView?: string };
        // v3: ligatures off by default, and "Theme & Flair" became "Appearance".
        if (version < 3) {
          if (p.flair) p.flair = { ...p.flair, ligatures: false };
          if (p.activeView === 'flair') p.activeView = 'appearance';
        }
        // v4: JetBrains Mono is the default code font (dropped Courier Prime / uninstalled options).
        if (version < 4 && p.flair && !['jetbrains', 'sfmono', 'consolas', 'system'].includes(p.flair.fontId)) {
          p.flair = { ...p.flair, fontId: 'jetbrains' };
        }
        return p as unknown as AppState;
      },
      // Only UI preferences and open tabs persist; file contents live in the FS provider.
      partialize: (s) => ({
        activeView: s.activeView,
        sidebarVisible: s.sidebarVisible,
        sidebarWidth: s.sidebarWidth,
        panelVisible: s.panelVisible,
        panelTab: s.panelTab,
        panelHeight: s.panelHeight,
        flair: s.flair,
        groups: s.groups,
        activeGroupId: s.activeGroupId,
        splitOrientation: s.splitOrientation,
        expanded: s.expanded,
        workspace: s.workspace,
        activeEditorThemeId: s.activeEditorThemeId,
        activeIconThemeId: s.activeIconThemeId,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppState>;
        // A previously opened local folder can't be reopened without a user gesture,
        // so always boot into the sample workspace and drop its stale tabs.
        const fromLocal = p.workspace?.kind === 'local';
        return {
          ...current,
          ...p,
          // Keep the sample workspace identity so its open tabs are restored after mount.
          workspace: fromLocal ? null : (p.workspace ?? null),
          flair: cleanFlair(p.flair),
          ...(fromLocal ? { groups: current.groups, activeGroupId: current.activeGroupId, expanded: current.expanded } : {}),
        };
      },
    },
  ),
);

export type { FileNode, Tab, EditorGroup, SidebarView, PanelTab, Problem } from './types';
