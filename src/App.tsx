import { MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import { useStore } from './store';
import { applyTheme } from './themes/applyTheme';
import { springFor } from './lib/motion';
import { useKeybindings } from './commands/useKeybindings';
import { startModelSync } from './monaco/models';
import { Workbench } from './components/workbench/Workbench';

export function App() {
  const animSpeed = useStore((s) => s.flair.animSpeed);
  useKeybindings();

  useEffect(() => {
    startModelSync();
    void useStore.getState().initWorkspace();
    // Theme & Flair: every change is applied live to CSS variables and Monaco.
    let last = useStore.getState().flair;
    return useStore.subscribe((s) => {
      if (s.flair !== last) {
        last = s.flair;
        applyTheme(s.flair);
      }
    });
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
    <MotionConfig transition={springFor(animSpeed)} reducedMotion={animSpeed === 0 ? 'always' : 'never'}>
      <Workbench />
    </MotionConfig>
  );
}
