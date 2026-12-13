import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { createFsSlice, type FsSlice } from './fsSlice';
import { createEditorSlice, type EditorSlice } from './editorSlice';
import { createLayoutSlice, type LayoutSlice } from './layoutSlice';
import { createFlairSlice, DEFAULT_FLAIR, type FlairSlice } from './flairSlice';
import { createNotifySlice, type NotifySlice } from './notifySlice';

export type AppState = FsSlice & EditorSlice & LayoutSlice & FlairSlice & NotifySlice;

export const useStore = create<AppState>()(
  persist(
    (...a) => ({
      ...createFsSlice(...a),
      ...createEditorSlice(...a),
      ...createLayoutSlice(...a),
      ...createFlairSlice(...a),
      ...createNotifySlice(...a),
    }),
    {
      name: 'mooncode:ui',
      version: 2,
      storage: createJSONStorage(() => localStorage),
      // v2: Nightshade makes Courier Prime the code font; move the old default over once.
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<AppState>;
        if (version < 2 && p.flair?.fontId === 'jetbrains') p.flair = { ...p.flair, fontId: 'courier' };
        return p as AppState;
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
          flair: { ...DEFAULT_FLAIR, ...p.flair },
          ...(fromLocal ? { groups: current.groups, activeGroupId: current.activeGroupId, expanded: current.expanded } : {}),
        };
      },
    },
  ),
);

export type { FileNode, Tab, EditorGroup, SidebarView, PanelTab, Problem } from './types';
