import { ChevronDown, Moon, PanelLeft, Search, Sun } from 'lucide-react';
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
      <button
        type="button"
        className="hidden min-h-8 max-w-[220px] items-center gap-1 truncate rounded-[var(--r-pill)] px-3 py-1 text-[length:var(--t-sm)] text-nav-muted hover:bg-[color-mix(in_srgb,var(--nav-ink)_12%,transparent)] hover:text-nav-ink sm:inline-flex"
        title="Switch workspace or clone a repository"
        onClick={() => useStore.getState().setGitDialog('workspaces')}
      >
        <span className="truncate">{workspace?.name ?? 'No folder open'}</span>
        <ChevronDown className="h-4 w-4 shrink-0" />
      </button>
      <div className="flex min-w-0 flex-1 justify-center px-2">
        <button type="button" className="nav-search" onClick={() => openPalette('files')} aria-label="Search files and commands">
          <Search className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span className="truncate">Search files and commands</span>
          <kbd className="ml-auto hidden md:inline-flex">{formatKeys('mod+p')}</kbd>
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
