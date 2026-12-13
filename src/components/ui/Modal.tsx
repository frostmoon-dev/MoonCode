import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
  open: boolean;
  /** Escape, a tap on the backdrop, or a close button. */
  onClose: () => void;
  title: string;
  titleId: string;
  /** Block closing while something is running. */
  locked?: boolean;
  wide?: boolean;
  children: ReactNode;
}

/** A modal on the native <dialog>: focus is trapped and returned by the browser. */
export function Modal({ open, onClose, title, titleId, locked, wide, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={wide ? 'w-[min(600px,calc(100vw-32px))]!' : undefined}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !locked) onClose();
      }}
    >
      {open && (
        <>
          <h2 id={titleId}>{title}</h2>
          {children}
        </>
      )}
    </dialog>
  );
}
