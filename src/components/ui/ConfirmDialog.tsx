import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useStore } from '../../store';

/** App-wide confirmation modal driven by `useStore().confirm(...)`. */
export function ConfirmDialog() {
  const dialog = useStore((s) => s.dialog);
  const resolve = useStore((s) => s.resolveDialog);
  const okRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!dialog) return;
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') resolve(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, resolve]);

  return (
    <AnimatePresence>
      {dialog && (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[18vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={() => resolve(false)}
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="mc-dialog-title"
            className="glass w-[380px] rounded-xl border border-line bg-elevated p-4 shadow-2xl"
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <h2 id="mc-dialog-title" className="text-sm font-semibold text-fg">
              {dialog.title}
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{dialog.message}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button className="rounded-md px-3 py-1.5 text-xs text-muted hover:bg-hover hover:text-fg" onClick={() => resolve(false)}>
                Cancel
              </button>
              <button
                ref={okRef}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  dialog.danger ? 'bg-danger text-white' : 'bg-accent text-accent-fg'
                } hover:brightness-110`}
                onClick={() => resolve(true)}
              >
                {dialog.confirmLabel ?? 'OK'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
