import { Command, FilePlus2, FolderGit2, GitBranchPlus, Search, Settings2, Sparkles, SquareTerminal } from 'lucide-react';
import { useStore } from '../../store';
import { Kbd } from '../ui/Kbd';

export function Welcome() {
  const st = useStore.getState;
  const actions = [
    { label: 'Clone a repository', keys: undefined, Icon: GitBranchPlus, run: () => st().setGitDialog('clone') },
    { label: 'Switch workspace', keys: undefined, Icon: FolderGit2, run: () => st().setGitDialog('workspaces') },
    { label: 'Ask Claude', keys: 'mod+shift+a', Icon: Sparkles, run: () => st().showView('claude') },
    { label: 'Go to file', keys: 'mod+p', Icon: Search, run: () => st().openPalette('files') },
    { label: 'Show all commands', keys: 'mod+shift+p', Icon: Command, run: () => st().openPalette('commands') },
    { label: 'New file', keys: 'alt+n', Icon: FilePlus2, run: () => st().startCreate('file') },
    { label: 'Toggle terminal', keys: 'mod+`', Icon: SquareTerminal, run: () => st().togglePanel('terminal') },
    { label: 'Appearance', keys: 'mod+,', Icon: Settings2, run: () => st().showView('appearance') },
  ];

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
      <div className="w-full max-w-md">
        <h1 className="text-ink">MoonCode</h1>
        <p className="mt-2 mb-6 text-[length:var(--t-base)] text-muted">Open a repository or start a file.</p>
        <ul className="list rounded-[var(--r-lg)] bg-fill/45 p-2">
          {actions.map(({ label, keys, Icon, run }) => (
            <li key={label} className="min-h-0! p-0!">
              <button
                type="button"
                onClick={run}
                className="welcome-item flex min-h-10 w-full items-center gap-3 rounded-[var(--r-xs)] px-3 text-left text-[length:var(--t-base)] text-ink hover:bg-fill"
              >
                <Icon className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} />
                <span className="flex-1">{label}</span>
                {keys && <Kbd keys={keys} />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
