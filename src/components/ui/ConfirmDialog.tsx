import { useEffect, useRef } from 'react';
import { useStore } from '../../store';

/** App-wide confirmation, driven by `useStore().confirm(...)`. Uses the native modal dialog. */
export function ConfirmDialog() {
  const dialog = useStore((s) => s.dialog);
  const resolve = useStore((s) => s.resolveDialog);
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const okRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (dialog && !el.open) {
      el.showModal();
      // Destructive actions start on Cancel, so Enter never deletes by accident.
      (dialog.danger ? cancelRef : okRef).current?.focus();
    } else if (!dialog && el.open) {
      el.close();
    }
  }, [dialog]);

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby="mc-dialog-title"
      aria-describedby="mc-dialog-message"
      onCancel={(e) => {
        e.preventDefault();
        resolve(false);
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) resolve(false);
      }}
    >
      {dialog && (
        <>
          <h2 id="mc-dialog-title">{dialog.title}</h2>
          <p id="mc-dialog-message" className="text-narration">
            {dialog.message}
          </p>
          <div className="dialog-actions">
            <button ref={cancelRef} type="button" className="btn" onClick={() => resolve(false)}>
              Cancel
            </button>
            <button ref={okRef} type="button" className={dialog.danger ? 'btn btn-danger' : 'btn btn-primary'} onClick={() => resolve(true)}>
              {dialog.confirmLabel ?? 'OK'}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
