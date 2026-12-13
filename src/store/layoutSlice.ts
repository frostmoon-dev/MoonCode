import type { StateCreator } from 'zustand';
import type { AppState } from './index';
import type { PanelTab, SidebarView } from './types';

export interface LayoutSlice {
  activeView: SidebarView;
  sidebarVisible: boolean;
  sidebarWidth: number;
  panelVisible: boolean;
  panelTab: PanelTab;
  panelHeight: number;
  palette: { open: boolean; mode: 'files' | 'commands' };
  /** Inline "new file/folder" input in the Explorer. */
  explorerCreate: { parent: string; kind: 'file' | 'dir' } | null;
  renamingPath: string | null;
  dialog: ConfirmDialog | null;

  showView: (view: SidebarView) => void;
  toggleSidebar: () => void;
  setSidebarWidth: (w: number) => void;
  togglePanel: (tab?: PanelTab) => void;
  showPanel: (tab: PanelTab) => void;
  setPanelHeight: (h: number) => void;
  openPalette: (mode: 'files' | 'commands') => void;
  closePalette: () => void;
  startCreate: (kind: 'file' | 'dir', parent?: string) => void;
  cancelCreate: () => void;
  setRenamingPath: (path: string | null) => void;
  confirm: (dialog: Omit<ConfirmDialog, 'resolve'>) => Promise<boolean>;
  resolveDialog: (ok: boolean) => void;
}

export interface ConfirmDialog {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
}

export const createLayoutSlice: StateCreator<AppState, [], [], LayoutSlice> = (set, get) => ({
  activeView: 'explorer',
  sidebarVisible: true,
  sidebarWidth: 280,
  // On a phone the editor needs the room; the panel opens from the status bar or a command.
  panelVisible: !window.matchMedia('(max-width: 600px)').matches,
  panelTab: 'terminal',
  panelHeight: 240,
  palette: { open: false, mode: 'files' },
  explorerCreate: null,
  renamingPath: null,
  dialog: null,

  showView(view) {
    const { activeView, sidebarVisible } = get();
    // Clicking the active icon collapses the sidebar, like VS Code.
    if (view === activeView && sidebarVisible) set({ sidebarVisible: false });
    else set({ activeView: view, sidebarVisible: true });
  },
  toggleSidebar() {
    set((s) => ({ sidebarVisible: !s.sidebarVisible }));
  },
  setSidebarWidth(w) {
    set({ sidebarWidth: Math.round(Math.min(600, Math.max(180, w))) });
  },
  togglePanel(tab) {
    const { panelVisible, panelTab } = get();
    if (tab && tab !== panelTab) set({ panelTab: tab, panelVisible: true });
    else set({ panelVisible: !panelVisible });
  },
  showPanel(tab) {
    set({ panelTab: tab, panelVisible: true });
  },
  setPanelHeight(h) {
    set({ panelHeight: Math.round(Math.min(window.innerHeight * 0.75, Math.max(120, h))) });
  },
  openPalette(mode) {
    set({ palette: { open: true, mode } });
  },
  closePalette() {
    set((s) => ({ palette: { ...s.palette, open: false } }));
  },
  startCreate(kind, parent) {
    const { selectedPath, entries } = get();
    // Default parent: the selected folder, or the folder of the selected file.
    let dir = parent;
    if (dir === undefined) {
      const sel = selectedPath ? entries[selectedPath] : undefined;
      dir = sel ? (sel.kind === 'dir' ? sel.path : sel.path.split('/').slice(0, -1).join('/')) : '';
    }
    if (dir) get().toggleExpanded(dir, true);
    set({ explorerCreate: { parent: dir, kind }, activeView: 'explorer', sidebarVisible: true, renamingPath: null });
  },
  cancelCreate() {
    set({ explorerCreate: null });
  },
  setRenamingPath(path) {
    set({ renamingPath: path, explorerCreate: null });
  },
  confirm(dialog) {
    get().dialog?.resolve(false);
    return new Promise<boolean>((resolve) => set({ dialog: { ...dialog, resolve } }));
  },
  resolveDialog(ok) {
    get().dialog?.resolve(ok);
    set({ dialog: null });
  },
});
