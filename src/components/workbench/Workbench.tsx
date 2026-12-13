import { ActivityBar } from './ActivityBar';
import { Sidebar } from './Sidebar';
import { StatusBar } from './StatusBar';
import { TitleBar } from './TitleBar';
import { Toasts } from './Toasts';
import { EditorArea } from '../editor/EditorArea';
import { BottomPanel } from '../panel/BottomPanel';
import { CommandPalette } from '../palette/CommandPalette';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { GitDialogs } from '../git/GitDialogs';

export function Workbench() {
  return (
    <div className="flex h-full flex-col overflow-hidden text-ink">
      <TitleBar />
      <div className="relative flex min-h-0 flex-1 gap-2 p-2 max-[600px]:gap-1.5 max-[600px]:p-1.5">
        <ActivityBar />
        <Sidebar />
        <main className="flex min-w-0 flex-1 flex-col gap-2">
          <section aria-label="Editor" className="pane relative min-h-0 flex-1">
            <EditorArea />
          </section>
          <BottomPanel />
        </main>
      </div>
      <StatusBar />
      <CommandPalette />
      <Toasts />
      <GitDialogs />
      <ConfirmDialog />
    </div>
  );
}
