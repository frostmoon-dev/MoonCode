import type { StateCreator } from 'zustand';
import type { AppState } from './index';
import type { OutputLine, Problem, TerminalMode, Toast, ToastKind } from './types';
import { uid } from '../lib/id';

const MAX_OUTPUT = 500;

export interface NotifySlice {
  toasts: Toast[];
  output: OutputLine[];
  problems: Problem[];
  terminalMode: TerminalMode;
  toast: (kind: ToastKind, title: string, message?: string) => void;
  dismissToast: (id: string) => void;
  log: (level: OutputLine['level'], text: string) => void;
  clearOutput: () => void;
  setProblems: (problems: Problem[]) => void;
  setTerminalMode: (mode: TerminalMode) => void;
}

export const createNotifySlice: StateCreator<AppState, [], [], NotifySlice> = (set, get) => ({
  toasts: [],
  output: [],
  problems: [],
  terminalMode: 'connecting',
  toast(kind, title, message) {
    const id = uid('toast');
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, kind, title, message }] }));
    setTimeout(() => get().dismissToast(id), kind === 'error' ? 7000 : 3800);
    if (kind === 'error' || kind === 'warning') get().log(kind === 'error' ? 'error' : 'warn', message ? `${title}: ${message}` : title);
  },
  dismissToast(id) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
  log(level, text) {
    set((s) => ({ output: [...s.output.slice(-(MAX_OUTPUT - 1)), { time: Date.now(), level, text }] }));
  },
  clearOutput() {
    set({ output: [] });
  },
  setProblems(problems) {
    set({ problems });
  },
  setTerminalMode(mode) {
    set({ terminalMode: mode });
  },
});
