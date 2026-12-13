import { AlertTriangle, Bell, GitBranch, Paintbrush, Radio, TerminalSquare, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { useStore, type SidebarView } from '../../store';
import { useChanges, useTheme } from '../../hooks';
import { languageForPath, languageLabel } from '../../monaco/languages';

function Item({ children, onClick, title }: { children: ReactNode; onClick?: () => void; title?: string }) {
  const cls = 'flex h-full items-center gap-1 px-2 whitespace-nowrap transition-colors';
  return onClick ? (
    <button type="button" title={title} onClick={onClick} className={`${cls} hover:bg-white/10`}>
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
  const theme = useTheme();
  const errors = problems.filter((p) => p.severity === 'error').length;
  const warnings = problems.filter((p) => p.severity === 'warning').length;
  const lang = tab ? languageLabel(languageForPath(tab.path)) : null;

  return (
    <footer className="glass relative z-10 flex h-6 shrink-0 items-center justify-between bg-status text-[11.5px] text-status-fg">
      <div className="flex h-full items-center">
        <Item title="Workspace" onClick={() => showView('explorer')}>
          <span className="font-medium">{workspace?.name ?? 'No folder'}</span>
        </Item>
        <Item title="Source Control" onClick={() => showView('scm')}>
          <GitBranch className="h-3.5 w-3.5" />
          main{changes > 0 ? '*' : ''}
          {changes > 0 && <span className="opacity-80">· {changes}</span>}
        </Item>
        <Item title="Problems" onClick={() => showPanel('problems')}>
          <XCircle className="h-3.5 w-3.5" /> {errors}
          <AlertTriangle className="ml-1 h-3.5 w-3.5" /> {warnings}
        </Item>
        <Item title={terminalMode === 'pty' ? 'Terminal connected to local shell' : 'Terminal running simulated shell'} onClick={() => showPanel('terminal')}>
          {terminalMode === 'pty' ? <Radio className="h-3.5 w-3.5" /> : <TerminalSquare className="h-3.5 w-3.5" />}
          {terminalMode === 'pty' ? 'Local shell' : terminalMode === 'connecting' ? 'Connecting…' : 'Simulated shell'}
        </Item>
      </div>
      <div className="flex h-full items-center">
        {tab && (
          <>
            <Item title="Go to Line" onClick={() => openPalette('commands')}>
              Ln {cursor.line}, Col {cursor.col}
              {cursor.selected > 0 && ` (${cursor.selected} selected)`}
            </Item>
            <Item title="Indentation">Spaces: 2</Item>
            <Item title="Encoding">UTF-8</Item>
            <Item title="End of Line">LF</Item>
            <Item title="Language Mode">{lang}</Item>
          </>
        )}
        <Item title="Theme & Flair" onClick={() => showView('flair')}>
          <Paintbrush className="h-3.5 w-3.5" /> {theme.name}
        </Item>
        <Item title="Notifications" onClick={() => showPanel('output')}>
          <Bell className="h-3.5 w-3.5" />
        </Item>
      </div>
    </footer>
  );
}
