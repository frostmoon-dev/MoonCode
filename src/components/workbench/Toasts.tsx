import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useStore } from '../../store';

const ICONS = {
  info: { Icon: Info, color: 'var(--mc-accent)' },
  success: { Icon: CheckCircle2, color: 'var(--mc-success)' },
  warning: { Icon: AlertTriangle, color: 'var(--mc-warning)' },
  error: { Icon: XCircle, color: 'var(--mc-danger)' },
};

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);

  return (
    <ol aria-live="polite" className="pointer-events-none fixed right-4 bottom-9 z-50 flex w-[340px] flex-col gap-2">
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const { Icon, color } = ICONS[t.kind];
          return (
            <motion.li
              key={t.id}
              layout
              initial={{ opacity: 0, x: 40, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.95 }}
              className="glass pointer-events-auto flex items-start gap-2.5 rounded-lg border border-line bg-elevated p-3 shadow-xl"
            >
              <Icon className="mt-px h-4 w-4 shrink-0" style={{ color }} />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-medium text-fg">{t.title}</p>
                {t.message && <p className="mt-0.5 text-[11.5px] leading-snug break-words text-muted">{t.message}</p>}
              </div>
              <button aria-label="Dismiss" className="rounded p-0.5 text-muted hover:bg-hover hover:text-fg" onClick={() => dismiss(t.id)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ol>
  );
}
