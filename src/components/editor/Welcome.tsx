import { Command, FilePlus2, FolderGit2, GitBranchPlus, Search, Settings2, SquareTerminal } from 'lucide-react';
import { useStore } from '../../store';
import { Kbd } from '../ui/Kbd';

export function Welcome() {
  const st = useStore.getState;
  const actions = [
    { label: 'Clone a repository', keys: undefined, Icon: GitBranchPlus, run: () => st().setGitDialog('clone') },
    { label: 'Switch workspace', keys: undefined, Icon: FolderGit2, run: () => st().setGitDialog('workspaces') },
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
        <p className="lead mt-2 mb-6">A quiet place to write code, right in your browser. Clone a repository to work on it from any device.</p>
        <ul className="list card px-[var(--s4)]! py-[var(--s1)]!">
          {actions.map(({ label, keys, Icon, run }) => (
            <li key={label} className="p-0! min-h-0!">
              <button
                type="button"
                onClick={run}
                className="-mx-2 flex min-h-11 w-[calc(100%+16px)] items-center gap-3 rounded-[var(--r-sm)] px-2 text-left text-[length:var(--t-base)] text-ink hover:bg-fill"
              >
                <Icon className="h-[18px] w-[18px] text-accent" strokeWidth={1.75} />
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
