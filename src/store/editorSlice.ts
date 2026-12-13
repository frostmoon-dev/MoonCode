import type { StateCreator } from 'zustand';
import type { AppState } from './index';
import type { EditorGroup, Tab, TabKind } from './types';
import { uid } from '../lib/id';

export const MAX_GROUPS = 3;

export interface EditorSlice {
  groups: EditorGroup[];
  activeGroupId: string;
  splitOrientation: 'horizontal' | 'vertical';
  cursor: { line: number; col: number; selected: number };
  /** A pending "jump to line" for the editor showing `path` to consume. */
  revealRequest: { path: string; line: number; col: number; nonce: number } | null;

  openFile: (path: string, opts?: { groupId?: string; kind?: TabKind }) => Promise<void>;
  closeTab: (groupId: string, tabId: string) => void;
  closeActiveTab: () => void;
  closeAllTabs: () => void;
  setActiveTab: (groupId: string, tabId: string) => void;
  focusGroup: (groupId: string) => void;
  moveTab: (groupId: string, fromIndex: number, toIndex: number) => void;
  splitEditor: (orientation: 'horizontal' | 'vertical') => void;
  closeGroup: (groupId: string) => void;
  cycleTab: (delta: number) => void;
  openAt: (path: string, line: number, col?: number) => Promise<void>;
  setCursor: (cursor: { line: number; col: number; selected: number }) => void;
  pruneTabs: (keep: (path: string) => boolean) => void;
  remapTabs: (move: (path: string) => string) => void;
  resetEditors: () => void;
  activeTab: () => Tab | null;
}

const newGroup = (tabs: Tab[] = [], activeTabId: string | null = null): EditorGroup => ({ id: uid('group'), tabs, activeTabId });
const INITIAL = newGroup();

export const createEditorSlice: StateCreator<AppState, [], [], EditorSlice> = (set, get) => {
  const updateGroup = (groupId: string, fn: (g: EditorGroup) => EditorGroup) =>
    set((s) => ({ groups: s.groups.map((g) => (g.id === groupId ? fn(g) : g)) }));

  /** Removes a tab and picks the neighbouring tab as the new active one. */
  const withoutTab = (g: EditorGroup, tabId: string): EditorGroup => {
    const idx = g.tabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return g;
    const tabs = g.tabs.filter((t) => t.id !== tabId);
    const activeTabId = g.activeTabId === tabId ? (tabs[Math.min(idx, tabs.length - 1)]?.id ?? null) : g.activeTabId;
    return { ...g, tabs, activeTabId };
  };

  return {
    groups: [INITIAL],
    activeGroupId: INITIAL.id,
    splitOrientation: 'horizontal',
    cursor: { line: 1, col: 1, selected: 0 },
    revealRequest: null,

    async openFile(path, opts) {
      const kind = opts?.kind ?? 'file';
      const node = get().entries[path];
      if (!node || node.kind !== 'file') return;
      await get().ensureLoaded(path);
      const groupId = opts?.groupId ?? get().activeGroupId;
      const group = get().groups.find((g) => g.id === groupId) ?? get().groups[0];
      const existing = group.tabs.find((t) => t.path === path && t.kind === kind);
      if (existing) {
        updateGroup(group.id, (g) => ({ ...g, activeTabId: existing.id }));
      } else {
        const tab: Tab = { id: uid('tab'), path, kind };
        updateGroup(group.id, (g) => {
          const idx = g.tabs.findIndex((t) => t.id === g.activeTabId);
          const tabs = [...g.tabs];
          tabs.splice(idx + 1, 0, tab);
          return { ...g, tabs, activeTabId: tab.id };
        });
      }
      set({ activeGroupId: group.id, selectedPath: path });
    },

    closeTab(groupId, tabId) {
      updateGroup(groupId, (g) => withoutTab(g, tabId));
      const g = get().groups.find((x) => x.id === groupId);
      if (g && g.tabs.length === 0 && get().groups.length > 1) get().closeGroup(groupId);
    },

    closeActiveTab() {
      const g = get().groups.find((x) => x.id === get().activeGroupId);
      if (g?.activeTabId) get().closeTab(g.id, g.activeTabId);
    },

    closeAllTabs() {
      get().resetEditors();
    },

    setActiveTab(groupId, tabId) {
      updateGroup(groupId, (g) => ({ ...g, activeTabId: tabId }));
      const tab = get().groups.find((g) => g.id === groupId)?.tabs.find((t) => t.id === tabId);
      set({ activeGroupId: groupId, selectedPath: tab?.path ?? get().selectedPath });
    },

    focusGroup(groupId) {
      if (get().activeGroupId !== groupId) set({ activeGroupId: groupId });
    },

    moveTab(groupId, from, to) {
      updateGroup(groupId, (g) => {
        const tabs = [...g.tabs];
        const [t] = tabs.splice(from, 1);
        if (!t) return g;
        tabs.splice(to, 0, t);
        return { ...g, tabs };
      });
    },

    splitEditor(orientation) {
      const { groups, activeGroupId } = get();
      if (groups.length >= MAX_GROUPS) {
        get().toast('info', `Up to ${MAX_GROUPS} editor groups are supported`);
        return;
      }
      const current = groups.find((g) => g.id === activeGroupId);
      const active = current?.tabs.find((t) => t.id === current.activeTabId);
      const tab = active ? { ...active, id: uid('tab') } : null;
      const g = newGroup(tab ? [tab] : [], tab?.id ?? null);
      const idx = groups.findIndex((x) => x.id === activeGroupId);
      const next = [...groups];
      next.splice(idx + 1, 0, g);
      set({ groups: next, activeGroupId: g.id, splitOrientation: orientation });
    },

    closeGroup(groupId) {
      const { groups } = get();
      if (groups.length === 1) {
        set({ groups: [{ ...groups[0], tabs: [], activeTabId: null }] });
        return;
      }
      const idx = groups.findIndex((g) => g.id === groupId);
      const next = groups.filter((g) => g.id !== groupId);
      set({ groups: next, activeGroupId: next[Math.max(0, idx - 1)].id });
    },

    cycleTab(delta) {
      const g = get().groups.find((x) => x.id === get().activeGroupId);
      if (!g || g.tabs.length < 2) return;
      const i = g.tabs.findIndex((t) => t.id === g.activeTabId);
      const next = g.tabs[(i + delta + g.tabs.length) % g.tabs.length];
      get().setActiveTab(g.id, next.id);
    },

    async openAt(path, line, col = 1) {
      await get().openFile(path);
      set({ revealRequest: { path, line, col, nonce: Date.now() } });
    },

    setCursor(cursor) {
      set({ cursor });
    },

    pruneTabs(keep) {
      set((s) => {
        let groups = s.groups.map((g) => g.tabs.filter((t) => !keep(t.path)).reduce((acc, t) => withoutTab(acc, t.id), g));
        if (groups.length > 1) groups = groups.filter((g) => g.tabs.length > 0);
        if (groups.length === 0) groups = [newGroup()];
        const activeGroupId = groups.some((g) => g.id === s.activeGroupId) ? s.activeGroupId : groups[0].id;
        return { groups, activeGroupId };
      });
    },

    remapTabs(move) {
      set((s) => ({ groups: s.groups.map((g) => ({ ...g, tabs: g.tabs.map((t) => ({ ...t, path: move(t.path) })) })) }));
    },

    resetEditors() {
      const g = newGroup();
      set({ groups: [g], activeGroupId: g.id });
    },

    activeTab() {
      const g = get().groups.find((x) => x.id === get().activeGroupId);
      return g?.tabs.find((t) => t.id === g.activeTabId) ?? null;
    },
  };
};
