import { MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import { useStore } from './store';
import { TRANSITION } from './lib/motion';
import { useKeybindings } from './commands/useKeybindings';
import { startModelSync } from './monaco/models';
import { Workbench } from './components/workbench/Workbench';

export function App() {
  useKeybindings();

  useEffect(() => {
    startModelSync();
    void useStore.getState().initWorkspace();
    void useStore.getState().loadExtensions();
  }, []);

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (Object.values(useStore.getState().entries).some((n) => n.content !== n.saved)) e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  return (
    <MotionConfig transition={TRANSITION} reducedMotion="user">
      <Workbench />
    </MotionConfig>
  );
}
