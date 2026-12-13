import { motion } from 'motion/react';
import { Command, FilePlus2, FolderOpen, Paintbrush, Search, SquareTerminal } from 'lucide-react';
import { useStore } from '../../store';
import { Kbd } from '../ui/Kbd';

export function Welcome() {
  const st = useStore.getState;
  const actions = [
    { label: 'Go to File', keys: 'mod+p', Icon: Search, run: () => st().openPalette('files') },
    { label: 'Show All Commands', keys: 'mod+shift+p', Icon: Command, run: () => st().openPalette('commands') },
    { label: 'New File', keys: 'alt+n', Icon: FilePlus2, run: () => st().startCreate('file') },
    { label: 'Open Folder', keys: 'mod+o', Icon: FolderOpen, run: () => st().openLocalFolder() },
    { label: 'Toggle Terminal', keys: 'mod+`', Icon: SquareTerminal, run: () => st().togglePanel('terminal') },
    { label: 'Theme & Flair', Icon: Paintbrush, run: () => useStore.setState({ activeView: 'flair', sidebarVisible: true }) },
  ];

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-canvas/40 p-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <motion.div
            className="h-12 w-12 rounded-full"
            style={{
              background: 'radial-gradient(circle at 35% 35%, var(--mc-fg), var(--mc-accent) 55%, transparent 72%)',
              boxShadow: '0 0 40px color-mix(in srgb, var(--mc-accent) 45%, transparent)',
            }}
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          />
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-fg">MoonCode</h1>
            <p className="text-[12px] text-muted">A fluid, customizable code editor in your browser.</p>
          </div>
        </div>
        <ul className="space-y-0.5">
          {actions.map(({ label, keys, Icon, run }, i) => (
            <motion.li key={label} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.03 * i }}>
              <button
                onClick={run}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] text-fg/90 transition hover:bg-hover hover:text-fg"
              >
                <Icon className="h-4 w-4 text-accent" />
                <span className="flex-1">{label}</span>
                {keys && <Kbd keys={keys} />}
              </button>
            </motion.li>
          ))}
        </ul>
      </motion.div>
    </div>
  );
}
