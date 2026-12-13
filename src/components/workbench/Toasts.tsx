import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useStore } from '../../store';

const ICONS = {
  info: { Icon: Info, cls: 'text-accent' },
  success: { Icon: CheckCircle2, cls: 'ok-icon' },
  warning: { Icon: AlertTriangle, cls: 'spark' },
  error: { Icon: XCircle, cls: '' },
};

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);

  return (
    <ol aria-live="polite" className="toasts bottom-10!">
      {toasts.map((t) => {
        const { Icon, cls } = ICONS[t.kind];
        return (
          <li key={t.id} role={t.kind === 'error' ? 'alert' : undefined} className={`toast ${t.kind === 'error' ? 'error' : ''}`}>
            <Icon className={`h-[18px] w-[18px] shrink-0 ${cls}`} strokeWidth={1.75} />
            <div className="min-w-0 flex-1 py-1">
              <p className="font-semibold">{t.title}</p>
              {t.message && <p className="mt-0.5 text-[length:var(--t-sm)] leading-snug break-words opacity-85">{t.message}</p>}
            </div>
            <button type="button" aria-label="Dismiss" className="close" onClick={() => dismiss(t.id)}>
              <X className="h-4 w-4" />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
