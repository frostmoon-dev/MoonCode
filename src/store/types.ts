import type { EntryKind } from '../fs/types';

export interface FileNode {
  path: string;
  kind: EntryKind;
  /** Current editor buffer. Undefined until the file is first opened (local folders load lazily). */
  content?: string;
  /** Content as last written to disk. */
  saved?: string;
}

export type TabKind = 'file' | 'diff';

export interface Tab {
  id: string;
  path: string;
  kind: TabKind;
}

export interface EditorGroup {
  id: string;
  tabs: Tab[];
  activeTabId: string | null;
}

export type SidebarView = 'explorer' | 'search' | 'scm' | 'claude' | 'extensions' | 'appearance';
export type PanelTab = 'terminal' | 'problems' | 'output';
export type ToastKind = 'info' | 'success' | 'warning' | 'error';

export interface Toast {
  id: string;
  kind: ToastKind;
  title: string;
  message?: string;
}

export interface Problem {
  path: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  line: number;
  col: number;
  source?: string;
  code?: string;
}

export interface OutputLine {
  time: number;
  level: 'info' | 'warn' | 'error';
  text: string;
}

export type TerminalMode = 'connecting' | 'pty' | 'simulated';
