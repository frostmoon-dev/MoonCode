import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
  children: ReactNode;
  size?: 'sm' | 'md';
}

/** Round icon button. The label is both the tooltip and the accessible name. */
export function IconButton({ label, active, children, size = 'sm', className = '', ...rest }: Props) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`icon-btn ${size === 'md' ? 'h-8! w-8!' : ''} ${active ? 'bg-nm-ctrl text-ink raise-xs' : ''} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
