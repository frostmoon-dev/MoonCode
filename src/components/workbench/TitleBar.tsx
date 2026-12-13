import { Moon, PanelLeft, Search, Sun } from 'lucide-react';
import { useStore } from '../../store';
import { toggleThemeMode, useThemeMode } from '../../themes/mode';
import { formatKeys } from '../../lib/platform';

export function TitleBar() {
  const workspace = useStore((s) => s.workspace);
  const openPalette = useStore((s) => s.openPalette);
  const toggleSidebar = useStore((s) => s.toggleSidebar);
  const sidebarVisible = useStore((s) => s.sidebarVisible);
  const mode = useThemeMode((s) => s.mode);
  const next = mode === 'dark' ? 'light' : 'dark';

  return (
    <header className="titlebar">
      <button
        type="button"
        className="nav-icon"
        aria-label={sidebarVisible ? 'Hide sidebar' : 'Show sidebar'}
        title={`${sidebarVisible ? 'Hide' : 'Show'} sidebar (${formatKeys('mod+b')})`}
        aria-pressed={sidebarVisible}
        onClick={toggleSidebar}
      >
        <PanelLeft className="h-5 w-5" strokeWidth={1.75} />
      </button>
      <span className="brand">MoonCode</span>
      <span className="hidden truncate text-[length:var(--t-sm)] text-nav-muted sm:inline" title="Workspace">
        {workspace?.name ?? 'No folder open'}
      </span>
      <div className="flex min-w-0 flex-1 justify-center px-2">
        <button type="button" className="nav-search" onClick={() => openPalette('files')} aria-label="Search files and commands">
          <Search className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span className="truncate">Search files and commands</span>
          <kbd className="ml-auto hidden md:inline">{formatKeys('mod+p')}</kbd>
        </button>
      </div>
      <button
        type="button"
        className="nav-icon"
        aria-label={`Switch to ${next} mode`}
        title={`Switch to ${next} mode`}
        onClick={toggleThemeMode}
      >
        {next === 'dark' ? <Moon className="h-5 w-5" strokeWidth={1.75} /> : <Sun className="h-5 w-5" strokeWidth={1.75} />}
      </button>
    </header>
  );
}
