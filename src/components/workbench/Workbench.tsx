import { ActivityBar } from './ActivityBar';
import { Sidebar } from './Sidebar';
import { StatusBar } from './StatusBar';
import { AmbientGlow } from './AmbientGlow';
import { Toasts } from './Toasts';
import { EditorArea } from '../editor/EditorArea';
import { BottomPanel } from '../panel/BottomPanel';
import { CommandPalette } from '../palette/CommandPalette';
import { ConfirmDialog } from '../ui/ConfirmDialog';

export function Workbench() {
  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-canvas text-fg">
      <AmbientGlow />
      <div className="relative flex min-h-0 flex-1">
        <ActivityBar />
        <Sidebar />
        <main className="relative flex min-w-0 flex-1 flex-col">
          <div className="glass relative min-h-0 flex-1 bg-surface-2/40">
            <EditorArea />
          </div>
          <BottomPanel />
        </main>
      </div>
      <StatusBar />
      <CommandPalette />
      <Toasts />
      <ConfirmDialog />
    </div>
  );
}
