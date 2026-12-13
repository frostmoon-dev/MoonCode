import { AlertTriangle, Bell, GitBranch, Moon, Radio, Sun, TerminalSquare, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { useStore, type SidebarView } from '../../store';
import { useChanges } from '../../hooks';
import { useThemeMode } from '../../themes/mode';
import { languageForPath, languageLabel } from '../../monaco/languages';

function Item({ children, onClick, title, className = '' }: { children: ReactNode; onClick?: () => void; title?: string; className?: string }) {
  const cls = `flex h-full items-center gap-1.5 rounded-[var(--r-pill)] px-2.5 whitespace-nowrap ${className}`;
  return onClick ? (
    <button type="button" title={title} onClick={onClick} className={`${cls} hover:bg-[color-mix(in_srgb,var(--nav-ink)_10%,transparent)] focus-visible:outline-[var(--nav-ink)]`}>
      {children}
    </button>
  ) : (
    <span title={title} className={cls}>
      {children}
    </span>
  );
}

export function StatusBar() {
  const workspace = useStore((s) => s.workspace);
  const cursor = useStore((s) => s.cursor);
  const problems = useStore((s) => s.problems);
  const terminalMode = useStore((s) => s.terminalMode);
  const tab = useStore((s) => s.activeTab());
  const showPanel = useStore((s) => s.showPanel);
  const showView = (view: SidebarView) => useStore.setState({ activeView: view, sidebarVisible: true });
  const openPalette = useStore((s) => s.openPalette);
  const changes = useChanges().length;
  const git = useStore((s) => s.git);
  const pref = useThemeMode((s) => s.pref);
  const mode = useThemeMode((s) => s.mode);
  const errors = problems.filter((p) => p.severity === 'error').length;
  const warnings = problems.filter((p) => p.severity === 'warning').length;
  const lang = tab ? languageLabel(languageForPath(tab.path)) : null;

  return (
    <footer className="flex h-7 shrink-0 items-center justify-between overflow-hidden bg-status px-1.5 text-[length:var(--t-xs)] text-status-ink">
      <div className="flex h-full min-w-0 items-center gap-0.5 py-0.5">
        <Item title="Workspace" onClick={() => showView('explorer')}>
          <span className="font-semibold">{workspace?.name ?? 'No folder'}</span>
        </Item>
        <Item title="Source control" onClick={() => showView('scm')}>
          <GitBranch className="h-3.5 w-3.5" />
          {git?.branch ?? 'main'}
          {changes > 0 ? '*' : ''}
          {changes > 0 && <span className="opacity-80">· {changes}</span>}
          {!!git?.ahead && <span className="num opacity-80">↑{git.ahead}</span>}
        </Item>
        <Item title="Problems" onClick={() => showPanel('problems')}>
          <XCircle className="h-3.5 w-3.5" /> {errors}
          <AlertTriangle className="ml-1 h-3.5 w-3.5" /> {warnings}
        </Item>
        <Item title={terminalMode === 'pty' ? 'Terminal connected to local shell' : 'Terminal running simulated shell'} onClick={() => showPanel('terminal')} className="max-[600px]:hidden">
          {terminalMode === 'pty' ? <Radio className="h-3.5 w-3.5" /> : <TerminalSquare className="h-3.5 w-3.5" />}
          {terminalMode === 'pty' ? 'Local shell' : terminalMode === 'connecting' ? 'Connecting…' : 'Simulated shell'}
        </Item>
      </div>
      <div className="ml-2 flex h-full items-center gap-0.5 py-0.5 max-[600px]:hidden">
        {tab && (
          <>
            <Item title="Go to line" onClick={() => openPalette('commands')}>
              Ln {cursor.line}, Col {cursor.col}
              {cursor.selected > 0 && ` (${cursor.selected} selected)`}
            </Item>
            <Item title="Indentation" className="max-[1100px]:hidden">Spaces: 2</Item>
            <Item title="Encoding" className="max-[1100px]:hidden">UTF-8</Item>
            <Item title="Line endings" className="max-[1100px]:hidden">LF</Item>
            <Item title="Language">{lang}</Item>
          </>
        )}
        <Item title={pref === 'system' ? `Colour mode: following the device (${mode})` : `Colour mode: ${mode}`} onClick={() => showView('appearance')}>
          {mode === 'dark' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          {pref === 'system' ? 'Auto' : mode === 'dark' ? 'Dark' : 'Light'}
        </Item>
        <Item title="Notifications" onClick={() => showPanel('output')}>
          <Bell className="h-3.5 w-3.5" />
        </Item>
      </div>
    </footer>
  );
}
